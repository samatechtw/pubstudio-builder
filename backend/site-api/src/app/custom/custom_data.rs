use serde_json::Value;
use std::{net::SocketAddr, sync::atomic::Ordering};

use axum::{
    extract::{ConnectInfo, Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    Extension, Json,
};
use lib_shared_site_api::{
    error::{api_error::ApiError, helpers::check_bad_form},
    util::json_extractor::PsJson,
};
use lib_shared_types::{
    dto::custom_data::custom_data_dto::{Action, CustomDataDto},
    shared::user::{RequestUser, UserType},
};
use serde::de::DeserializeOwned;

use validator::Validate;

use crate::{api_context::ApiContext, middleware::auth::verify_site_owner};

use super::{
    add_column::add_column, add_row::add_row, create_table::create_table,
    delete_table::delete_table, get_row::get_row, list_rows::list_rows, list_tables::list_tables,
    modify_column::modify_column, remove_column::remove_column, remove_row::remove_row,
    update_row::update_row, update_table::update_table,
};

pub fn parse_request_data<T: DeserializeOwned>(data: Value) -> Result<T, ApiError> {
    serde_json::from_value(data).map_err(|e| ApiError::bad_request().message(e.to_string()))
}

pub async fn custom_data(
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(id): Path<String>,
    State(context): State<ApiContext>,
    Extension(user): Extension<RequestUser>,
    PsJson(dto): PsJson<CustomDataDto>,
) -> Result<(StatusCode, Response), ApiError> {
    check_bad_form(dto.validate())?;
    let public = match user.user_type {
        UserType::Anonymous => true,
        UserType::Cron => return Err(ApiError::forbidden()),
        UserType::Admin => false,
        UserType::Owner => match verify_site_owner(&context, &user, &id).await {
            Ok(()) => false,
            Err(e) if e.status == StatusCode::FORBIDDEN => true,
            Err(e) => return Err(e),
        },
    };
    if public
        && !matches!(
            dto.action,
            Action::AddRow | Action::GetRow | Action::UpdateRow
        )
    {
        return Err(ApiError::forbidden());
    }

    if matches!(dto.action, Action::AddRow) || (public && dto.action == Action::UpdateRow) {
        // HTTPS ingress loses the original client IP. Forwarded headers can be spoofed.
        let attempts = context
            .cache
            .submissions
            .get_with((id.clone(), peer.ip()), async { Default::default() })
            .await;
        if attempts.fetch_add(1, Ordering::Relaxed) >= 10 {
            return Err(ApiError {
                status: StatusCode::TOO_MANY_REQUESTS,
                ..ApiError::bad_request().message("Too many submissions. Try again in a minute.")
            });
        }
    }

    return match dto.action {
        Action::CreateTable => {
            let response = create_table(&context, &id, dto.data).await?;

            Ok((StatusCode::CREATED, Json(response).into_response()))
        }
        Action::UpdateTable => {
            let response = update_table(&context, &id, dto.data).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::DeleteTable => {
            delete_table(&context, &id, dto.data).await?;

            Ok((
                StatusCode::NO_CONTENT,
                StatusCode::NO_CONTENT.into_response(),
            ))
        }
        Action::AddRow => {
            let response = add_row(&context, &id, dto.data, public).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::RemoveRow => {
            remove_row(&context, &id, dto.data).await?;

            Ok((
                StatusCode::NO_CONTENT,
                StatusCode::NO_CONTENT.into_response(),
            ))
        }
        Action::ListTables => {
            let response = list_tables(&context, &id, dto.data).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::ListRows => {
            let response = list_rows(&context, &id, dto.data).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::GetRow => {
            let response = get_row(&context, &id, dto.data, public).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::UpdateRow => {
            let response = update_row(&context, &id, dto.data, public).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::AddColumn => {
            let response = add_column(&context, &id, dto.data).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::RemoveColumn => {
            let response = remove_column(&context, &id, dto.data).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
        Action::ModifyColumn => {
            let response = modify_column(&context, &id, dto.data).await?;

            Ok((StatusCode::OK, Json(response).into_response()))
        }
    };
}
