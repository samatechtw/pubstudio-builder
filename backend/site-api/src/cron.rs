use lib_shared_site_api::util::schedule::spawn_daily;

use crate::{
    api_context::ApiContext,
    app::{backup::backup_sites::backup_sites_helper, usage::helpers::persist_usage_helper},
};

async fn run_if_writable(context: ApiContext, job: impl AsyncFnOnce(ApiContext)) {
    if let Some(_guard) = context.allow_writes().await {
        job(context.clone()).await;
    }
}

pub fn setup_cron_jobs(context: &ApiContext) {
    let job_context = context.clone();
    spawn_daily("BackupSites", 0, move || {
        run_if_writable(job_context.clone(), backup_sites_helper)
    });

    let job_context = context.clone();
    spawn_daily("PersistUsage", 0, move || {
        run_if_writable(job_context.clone(), persist_usage_helper)
    });
}
