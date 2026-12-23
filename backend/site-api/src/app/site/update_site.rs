use axum::{
    extract::{Path, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::Utc;
use lib_command_replay::CollaborationServerMessage;
use lib_shared_site_api::{
    db::db_error::DbError,
    error::{api_error::ApiError, helpers::check_bad_form},
    util::json_extractor::PsJson,
    validator::site_data_len_validator::SiteDataValidator,
};
use lib_shared_types::{
    constants::operation_floor,
    dto::site_api::{
        site_viewmodel::{to_api_response, SiteViewModel},
        update_site_dto::{UpdateSiteDto, UpdateSiteDtoWithContentUpdatedAt},
    },
    error::api_error::ApiErrorCode,
    shared::user::{RequestUser, UserType},
};
use validator::Validate;

use crate::{
    api_context::ApiContext, app::ssg::generate_static::spawn_regenerate_static_pages,
    middleware::auth::verify_site_owner,
};

pub async fn update_site(
    Path(id): Path<String>,
    State(context): State<ApiContext>,
    Extension(user): Extension<RequestUser>,
    PsJson(dto): PsJson<UpdateSiteDto>,
) -> Result<(StatusCode, Json<SiteViewModel>), ApiError> {
    check_bad_form(dto.validate())?;
    verify_site_owner(&context, &user, &id).await?;

    let site_metadata = context
        .metadata_repo
        .get_site_metadata(&id)
        .await
        .map_err(|e| ApiError::not_found().message(e))?;

    let site_type = site_metadata.site_type;
    if site_metadata.disabled
        && user.user_type != UserType::Admin
        && user.user_type != UserType::Cron
    {
        return Err(ApiError::forbidden());
    }

    // Validate
    let validator = SiteDataValidator::new(site_type);
    if let Some(value) = &dto.context {
        validator.validate_context(value)?;
    }
    if let Some(value) = &dto.history {
        validator.validate_history(value)?;
    }
    if let Some(value) = &dto.pages {
        validator.validate_pages(value)?;
    }
    let base_revision = dto.base_revision;
    let has_update_key = dto.update_key.is_some();
    let replaces_document = dto.version.is_some()
        || dto.context.is_some()
        || dto.defaults.is_some()
        || dto.pages.is_some()
        || dto.page_order.is_some();

    if replaces_document && base_revision.is_none() {
        return Err(
            ApiError::bad_request().message("base_revision is required for document changes")
        );
    }
    let document_changed = replaces_document || dto.name.is_some();

    // Update `content_updated_at` if any of `defaults`, `context`, or `pages` changes.
    let mut content_updated_at: Option<i64> = None;

    if dto.defaults.is_some() || dto.context.is_some() || dto.pages.is_some() {
        content_updated_at = Some(Utc::now().timestamp_millis());
    }

    let site = context
        .site_repo
        .update_site(
            &id,
            UpdateSiteDtoWithContentUpdatedAt {
                dto,
                content_updated_at,
            },
        )
        .await
        .map_err(|e| match e {
            DbError::NoUpdate => ApiError::bad_request()
                .code(ApiErrorCode::NoUpdates)
                .message("No updates were made for the request.".to_string()),
            DbError::EntityNotFound() => {
                if base_revision.is_some() {
                    ApiError {
                        status: StatusCode::CONFLICT,
                        code: ApiErrorCode::UpdateStale,
                        message: "base_revision did not match".into(),
                    }
                } else if has_update_key {
                    ApiError::bad_request()
                        .code(ApiErrorCode::UpdateStale)
                        .message("update_key did not match")
                } else {
                    ApiError::not_found()
                }
            }
            DbError::Query(e) => ApiError::bad_request()
                .message("Error occurred during the database query: ".to_string() + &e),
            _ => ApiError::internal_error().message(e),
        })?;

    // Reset site data cache. This only needs to be done if there's no draft, but we would have to do
    // extra work to determine that, so it's easier and more efficient just to let get_current_site
    // take care of refreshing the cache
    context.cache.remove_site(&id).await;
    context.cache.sync().await;
    context
        .cache
        .create_or_update_usage(&id, site.calculate_site_size(), site_type)
        .await;

    // A site with no separate draft version is published live on save, so
    // its static pages must be regenerated (debounced via content_updated_at)
    if site.published && content_updated_at.is_some() {
        spawn_regenerate_static_pages(&context, &id, Some(site.content_updated_at));
    }

    if document_changed {
        context.collaboration.publish(
            id,
            CollaborationServerMessage::SnapshotReset {
                revision: site.revision,
                operation_floor: operation_floor(site.revision),
                content_updated_at: site.content_updated_at,
            },
        );
    }

    Ok((StatusCode::OK, Json(to_api_response(site))))
}
