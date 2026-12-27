use axum::{
    extract::{Path, State},
    Extension,
};
use lib_shared_site_api::error::api_error::ApiError;
use lib_shared_types::shared::user::RequestUser;

use crate::{
    api_context::ApiContext, app::site::collaboration::publish_snapshot_reset,
    db::site_repo::RestoreGuard, middleware::auth::verify_site_owner,
};

use super::{
    backup_sites::backup_site_locked,
    helpers::{check_s3_config, get_backup_from_r2},
};

// Saving the current site can prune the requested backup.
async fn prepare_restore(
    download: impl std::future::Future<Output = Result<Vec<u8>, ApiError>>,
    save_current: impl std::future::Future<Output = Result<(), String>>,
) -> Result<Vec<u8>, ApiError> {
    let data = download.await?;
    save_current
        .await
        .map_err(|e| ApiError::internal_error().message(e))?;
    Ok(data)
}

pub async fn restore_backup(
    Path((site_id, backup_id)): Path<(String, String)>,
    State(context): State<ApiContext>,
    Extension(user): Extension<RequestUser>,
) -> Result<(), ApiError> {
    verify_site_owner(&context, &user, &site_id).await?;
    check_s3_config(&context.config)?;

    let backup_id_int = backup_id
        .parse::<u32>()
        .map_err(|_| ApiError::bad_request().message("Failed to parse backup ID"))?;

    let _guard = context.backup_locks.lock(&site_id).await;
    // Get site backup to be restored
    let backup = context
        .backup_repo
        .get_backup(backup_id_int)
        .await
        .map_err(|e| ApiError::not_found().message(e))?;

    // Verify the backup site_id matches the request site_id
    if backup.site_id != site_id {
        return Err(
            ApiError::bad_request().message("Backup site_id does not match the request site_id")
        );
    }

    // Run the backup procedure to save the current site
    let site = context
        .metadata_repo
        .get_site_metadata(&site_id)
        .await
        .map_err(|e| ApiError::not_found().message(e))?;

    let conn = context
        .site_repo
        .get_db_conn(&site_id)
        .await
        .map_err(|e| ApiError::internal_error().message(e))?;
    let guard = RestoreGuard::new(conn)
        .await
        .map_err(|e| ApiError::internal_error().message(e))?;
    let data = prepare_restore(
        get_backup_from_r2(context.config.exec_env, &context.s3_client, &backup.url),
        async { backup_site_locked(&context, site).await.map(|_| ()) },
    )
    .await?;
    context
        .site_repo
        .replace_from_backup(&site_id, data, guard)
        .await
        .map_err(|e| ApiError::internal_error().message(e))?;
    context.cache.remove_site(&site_id).await;
    publish_snapshot_reset(&context, &site_id).await;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    #[tokio::test]
    async fn downloads_before_safety_backup_prunes_target() {
        let target = Cell::new(Some(vec![1, 2]));
        let data = prepare_restore(
            async { target.take().ok_or_else(ApiError::not_found) },
            async {
                target.set(None);
                Ok(())
            },
        )
        .await
        .unwrap();
        assert_eq!(data, vec![1, 2]);
    }

    #[tokio::test]
    async fn failed_safety_backup_blocks_replacement() {
        assert!(
            prepare_restore(async { Ok(vec![1]) }, async { Err("upload failed".into()) })
                .await
                .is_err()
        );
    }

    #[tokio::test]
    async fn failed_download_skips_safety_backup() {
        assert!(
            prepare_restore(async { Err(ApiError::not_found()) }, async { panic!() })
                .await
                .is_err()
        );
    }
}
