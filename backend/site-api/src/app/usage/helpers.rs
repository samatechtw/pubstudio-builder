use std::collections::HashMap;

use super::notify::check_usage;
use chrono::Utc;
use lib_shared_site_api::db::db_error::DbError;
use lib_shared_types::entity::site_api::{
    site_metadata_entity::UpdateSiteMetadataEntity, site_usage_entity::SiteUsageEntityWithTotals,
};
use tracing::{error, info};

use crate::api_context::ApiContext;

pub async fn populate_usage_cache(context: &ApiContext) -> Result<(), DbError> {
    let result = context.usage_repo.list_usage_totals().await?;

    for usage in &result {
        let site_id = &usage.site_id;

        let usage_totals = SiteUsageEntityWithTotals {
            id: usage.id,
            site_id: site_id.clone(),
            request_count: 0,
            total_request_count: usage.total_request_count,
            site_view_count: 0,
            total_site_view_count: usage.total_site_view_count,
            request_error_count: 0,
            total_bandwidth: 0,
            current_monthly_bandwidth: usage.current_monthly_bandwidth,
            page_views: HashMap::new(),
            total_page_views: usage.total_page_views.clone(),
            start_time: Utc::now(), // Discarded
            end_time: Utc::now(),   // Discarded
        };
        let site = context
            .site_repo
            .get_site_latest_version(site_id, true)
            .await?;

        let site_metadata = context.metadata_repo.get_site_metadata(site_id).await?;

        context
            .cache
            .reset_usage(
                &usage_totals,
                site.calculate_site_size(),
                site_metadata.site_type,
            )
            .await;
    }
    Ok(())
}

async fn persist_custom_data_usage(context: &ApiContext, site_id: &str) -> Result<i64, DbError> {
    let usage = context
        .custom_data_info_repo
        .get_custom_tables_size(site_id)
        .await?;
    context
        .metadata_repo
        .update_site_metadata(site_id, &UpdateSiteMetadataEntity::custom_data_usage(usage))
        .await?;
    Ok(usage)
}

pub async fn persist_usage_helper(context: ApiContext) {
    // The admin action and nightly job can run at the same time.
    static PERSIST_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _guard = PERSIST_LOCK.lock().await;

    // insert_usage skips an apparently empty cache, and moka's entry count lags recent writes
    context.cache.sync().await;
    let cache_length = context.cache.cache.weighted_size();
    let saved = context.usage_repo.insert_usage(&context.cache.cache).await;
    context.cache.reset_bandwidth().await;

    let sites = match context.usage_repo.list_usage_checks(Utc::now()).await {
        Ok(sites) => sites,
        Err(e) => {
            error!(err = e.to_string(), "Failed to load site usage");
            return;
        }
    };
    if let Err(e) = saved {
        error!(err = e.to_string(), "Failed to save site usage to DB");
    } else {
        let monthly = sites
            .iter()
            .map(|s| (s.id.clone(), s.current_bandwidth))
            .collect();
        context.cache.set_monthly_bandwidth(&monthly).await;
    }

    let mut total = 0;
    for mut site in sites {
        let usage = match persist_custom_data_usage(&context, &site.id).await {
            Ok(usage) => {
                total += usage;
                Some(usage)
            }
            Err(e) => {
                error!(
                    err = e.to_string(),
                    site_id = site.id,
                    "Failed to save custom data usage"
                );
                None
            }
        };
        if check_usage(&context.config, &mut site, usage).await {
            if let Err(e) = context.usage_repo.save_notices(&site).await {
                error!(
                    err = e.to_string(),
                    site_id = site.id,
                    "Failed to save usage notices"
                );
            }
        }
    }

    info!("Persisted site data cache and custom data usage, len={cache_length}, usage={total}");
}
