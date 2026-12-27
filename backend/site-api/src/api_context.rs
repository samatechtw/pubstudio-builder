use lib_shared_site_api::maintenance::MaintenanceStatus;
use lib_shared_site_api::{
    cache::app_cache::AppCache, clients::s3_client::S3Client, collaboration::CollaborationHub,
    reqwest::Client,
};

use crate::{
    config::Config,
    db::{
        backup_repo::DynBackupRepo, custom_data_info_repo::DynCustomDataInfoRepo,
        custom_data_repo::DynCustomDataRepo, site_repo::DynSiteRepo,
        sites_metadata_repo::DynSitesMetadataRepo, usage_repo::DynUsageRepo,
    },
};
use std::sync::Arc;

#[derive(Clone)]
pub struct ApiContext {
    pub maintenance: Arc<tokio::sync::RwLock<MaintenanceStatus>>,
    pub config: Arc<Config>,
    pub session_client: Client,
    pub s3_client: S3Client,
    pub metadata_repo: DynSitesMetadataRepo,
    pub backup_locks: Arc<crate::app::backup::BackupLocks>,
    pub backup_repo: DynBackupRepo,
    pub site_repo: DynSiteRepo,
    pub usage_repo: DynUsageRepo,
    pub custom_data_info_repo: DynCustomDataInfoRepo,
    pub custom_data_repo: DynCustomDataRepo,
    pub cache: AppCache,
    pub collaboration: CollaborationHub,
}

impl ApiContext {
    pub async fn allow_writes(
        &self,
    ) -> Option<tokio::sync::RwLockReadGuard<'_, MaintenanceStatus>> {
        let status = self.maintenance.read().await;
        (*status == MaintenanceStatus::None).then_some(status)
    }
}
