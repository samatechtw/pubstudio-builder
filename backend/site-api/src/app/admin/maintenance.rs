use axum::{extract::State, Json};
use lib_shared_site_api::{error::api_error::ApiError, util::json_extractor::PsJson};

use crate::{api_context::ApiContext, middleware::maintenance::Maintenance};

pub async fn set_maintenance(
    State(context): State<ApiContext>,
    PsJson(mode): PsJson<Maintenance>,
) -> Result<Json<Maintenance>, ApiError> {
    let mut status = context.maintenance.write().await;
    context
        .metadata_repo
        .set_maintenance_status(mode.status)
        .await
        .map_err(|e| ApiError::internal_error().message(e))?;
    *status = mode.status;
    Ok(Json(mode))
}
