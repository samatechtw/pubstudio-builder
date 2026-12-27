use axum::{
    extract::{Path, State},
    Extension,
};
use lib_shared_site_api::{error::api_error::ApiError, util::json_extractor::PsJson};
use lib_shared_types::shared::user::RequestUser;
use serde::Deserialize;

use crate::{
    api_context::ApiContext, db::backup_repo::MAX_PINNED_BACKUPS,
    middleware::auth::verify_site_owner,
};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SetBackupPin {
    pinned: bool,
}

pub async fn set_backup_pin(
    Path((site_id, id)): Path<(String, u32)>,
    State(context): State<ApiContext>,
    Extension(user): Extension<RequestUser>,
    PsJson(body): PsJson<SetBackupPin>,
) -> Result<(), ApiError> {
    verify_site_owner(&context, &user, &site_id).await?;
    let _guard = context.backup_locks.lock(&site_id).await;
    let backup = context
        .backup_repo
        .get_backup(id)
        .await
        .map_err(|_| ApiError::not_found())?;
    if backup.site_id != site_id {
        return Err(ApiError::not_found());
    }
    if !context
        .backup_repo
        .set_pinned(&site_id, id, body.pinned)
        .await
        .map_err(|e| ApiError::internal_error().message(e))?
    {
        return Err(ApiError::bad_request().message(format!(
            "At most {MAX_PINNED_BACKUPS} backups can be pinned per site"
        )));
    }
    Ok(())
}
