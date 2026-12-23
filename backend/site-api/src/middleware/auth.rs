use axum::{
    body::Body,
    extract::{Path, State},
    http::{Request, StatusCode},
    middleware::Next,
    response::Response,
};
use axum_extra::headers::{authorization::Bearer, Authorization};
use lib_shared_site_api::{
    auth::{
        util::{extract_bearer, extract_bearer_optional},
        verify_jwt::verify_jwt,
    },
    error::api_error::ApiError,
};
use lib_shared_types::error::api_error::ApiErrorCode;
use lib_shared_types::shared::user::{RequestUser, UserType};

use crate::{
    api_context::ApiContext,
    db::db_cache_layer::{get_metadata_from_cache_or_repo, get_site_from_cache_or_repo},
};

// Verify that the requestor ID matches the Site Owner
// Note -- this assumes all Owner endpoints include a site_id
pub async fn verify_site_owner(
    context: &ApiContext,
    user: &RequestUser,
    site_id: &str,
) -> Result<(), ApiError> {
    if user.user_type == UserType::Owner {
        let site_metadata = context
            .metadata_repo
            .get_site_metadata(site_id)
            .await
            .map_err(|_| ApiError::not_found())?;

        verify_owner_id(user, &site_metadata.owner_id)?;
    }
    Ok(())
}

pub fn verify_owner_id(user: &RequestUser, owner_id: &str) -> Result<(), ApiError> {
    if user.user_type == UserType::Owner {
        let user_id = user.user_id.ok_or(ApiError::unauthorized())?;
        if owner_id != user_id.to_string() {
            return Err(ApiError::forbidden());
        }
    }
    Ok(())
}

pub fn check_auth_bypass(context: &ApiContext, token: &str) -> bool {
    if let Some(bypass_key) = &context.config.auth_bypass_api_key {
        return bypass_key == token;
    }
    false
}

pub async fn authenticate_token(
    context: &ApiContext,
    token: &str,
    expected_types: &[UserType],
) -> Result<RequestUser, ApiError> {
    if check_auth_bypass(context, token) {
        return Ok(RequestUser {
            user_type: UserType::Admin,
            user_id: None,
        });
    }
    let user_token = verify_jwt(context.config.admin_public_key.to_string(), token)?;
    if !expected_types.contains(&user_token.user_type) {
        return Err(ApiError::forbidden());
    }
    // Platform-to-site calls use a signed service token independent of admin logins.
    if !user_token.service {
        verify_session(context, token).await?;
    }
    Ok(RequestUser {
        user_type: user_token.user_type,
        user_id: Some(user_token.user_id),
    })
}

async fn verify_session(context: &ApiContext, token: &str) -> Result<(), ApiError> {
    let Some(url) = &context.config.platform_api_url else {
        return Ok(());
    };
    let response = context
        .session_client
        .get(format!("{}/api/auth/session", url.trim_end_matches('/')))
        .bearer_auth(token)
        .send()
        .await;
    match response.map(|r| r.status()) {
        Ok(StatusCode::NO_CONTENT) => Ok(()),
        Ok(StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN) => {
            Err(ApiError::unauthorized().code(ApiErrorCode::InvalidAuth))
        }
        _ => Err(ApiError {
            status: StatusCode::SERVICE_UNAVAILABLE,
            ..ApiError::internal_error().message("Session verification unavailable")
        }),
    }
}

pub async fn auth_admin(
    State(context): State<ApiContext>,
    request: Request<Body>,
    next: Next,
) -> Result<Response, ApiError> {
    let (bearer, request) = extract_bearer(request).await?;

    auth_user(vec![UserType::Admin], bearer, context, request, next).await
}

pub async fn auth_admin_owner(
    State(context): State<ApiContext>,
    request: Request<Body>,
    next: Next,
) -> Result<Response, ApiError> {
    let (bearer, request) = extract_bearer(request).await?;

    auth_user(
        vec![UserType::Admin, UserType::Owner],
        bearer,
        context,
        request,
        next,
    )
    .await
}

pub async fn auth_owner(
    State(context): State<ApiContext>,
    request: Request<Body>,
    next: Next,
) -> Result<Response, ApiError> {
    let (bearer, request) = extract_bearer(request).await?;

    auth_user(vec![UserType::Owner], bearer, context, request, next).await
}

pub async fn auth_admin_owner_anonymous(
    State(context): State<ApiContext>,
    request: Request<Body>,
    next: Next,
) -> Result<Response, ApiError> {
    let (bearer_opt, mut request) = extract_bearer_optional(request).await;
    if let Some(bearer) = bearer_opt {
        auth_user(
            vec![UserType::Admin, UserType::Owner],
            bearer,
            context,
            request,
            next,
        )
        .await
    } else {
        request.extensions_mut().insert(RequestUser {
            user_type: UserType::Anonymous,
            user_id: None,
        });
        Ok(next.run(request).await)
    }
}

pub async fn auth_user(
    expected_types: Vec<UserType>,
    auth: Authorization<Bearer>,
    context: ApiContext,
    mut request: Request<Body>,
    next: Next,
) -> Result<Response, ApiError> {
    let user = authenticate_token(&context, auth.token(), &expected_types).await?;
    request.extensions_mut().insert(user);
    Ok(next.run(request).await)
}

pub async fn error_cache(
    State(context): State<ApiContext>,
    Path(site_id): Path<String>,
    request: Request<Body>,
    next: Next,
) -> Response {
    let response = next.run(request).await;
    if response.status() != StatusCode::OK {
        // Usage tracking must preserve the original response, including auth failures.
        let Ok(metadata) = get_metadata_from_cache_or_repo(&context, &site_id).await else {
            return response;
        };
        let Ok(cached) = get_site_from_cache_or_repo(&context, &site_id).await else {
            return response;
        };
        context
            .cache
            .increase_request_error_count(
                &site_id,
                cached.site.calculate_site_size(),
                metadata.site_type,
            )
            .await;
    }
    response
}
