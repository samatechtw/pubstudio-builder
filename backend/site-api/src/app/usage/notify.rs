use std::future::Future;

use lib_shared_site_api::mail::send_mail;
use lib_shared_types::shared::core::ExecEnv;
use tracing::error;

use crate::{config::Config, db::usage_repo::SiteUsageCheck, util::mail_helpers::make_mail_params};

#[derive(Debug, PartialEq)]
enum Resource {
    Bandwidth,
    CustomData,
}

fn threshold(usage: u64, allowance: u64) -> u8 {
    if usage == 0 {
        0
    } else if usage >= allowance {
        100
    } else if usage >= allowance - allowance / 10 {
        90
    } else {
        0
    }
}

async fn update_notices<F: Future<Output = bool>>(
    site: &mut SiteUsageCheck,
    env: ExecEnv,
    custom_data: Option<i64>,
    mut send: impl FnMut(&SiteUsageCheck, Resource, u8) -> F,
) -> bool {
    let mut changed = false;
    let bandwidth = threshold(site.bandwidth, site.site_type.get_bandwidth_allowance(env));
    let last = if site.bandwidth_notice_month == site.month {
        site.bandwidth_notice
    } else {
        0
    };
    if bandwidth > last && send(site, Resource::Bandwidth, bandwidth).await {
        site.bandwidth_notice_month.clone_from(&site.month);
        site.bandwidth_notice = bandwidth;
        changed = true;
    }

    if let Some(usage) = custom_data {
        let allowance = site.site_type.get_custom_data_allowance(env);
        let level = threshold(usage as u64, allowance as u64);
        if level < site.custom_data_notice
            || (level > site.custom_data_notice && send(site, Resource::CustomData, level).await)
        {
            site.custom_data_notice = level;
            changed = true;
        }
    }
    changed
}

pub async fn check_usage(
    config: &Config,
    site: &mut SiteUsageCheck,
    custom_data: Option<i64>,
) -> bool {
    update_notices(
        site,
        config.exec_env,
        custom_data,
        |site, resource, level| {
            let id = site.id.clone();
            let (name, advice) = match resource {
                Resource::Bandwidth => (
                    "monthly bandwidth",
                    format!(
                        "Usage month: {} (UTC). Bandwidth resets each month.",
                        site.month
                    ),
                ),
                Resource::CustomData => (
                    "custom data",
                    "Delete unused custom tables or entries to free up space.".to_string(),
                ),
            };
            let params = make_mail_params(config, &site.owner_email);
            let subject = format!("PubStudio site reached {level}% of its {name} limit");
            let text = format!(
                "Site {id} has used at least {level}% of its {name} allowance.\n\n\
             {advice}\n\n{}/build/{id}",
                params.frontend_url
            );
            async move {
                if let Err(e) = send_mail(params.params, &subject, Some(text), None).await {
                    error!(
                        err = e.to_string(),
                        site_id = id,
                        "Failed to send {name} notice"
                    );
                    return false;
                }
                true
            }
        },
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::usage_repo::{UsageRepo, UsageRepoTrait};
    use Resource::*;

    #[test]
    fn threshold_rounds_up_to_whole_bytes() {
        assert_eq!(threshold(0, 0), 0);
        assert_eq!(threshold(1, 0), 100);
        assert_eq!(threshold(3686, 4096), 0);
        assert_eq!(threshold(3687, 4096), 90);
        assert_eq!(threshold(4096, 4096), 100);
    }

    #[tokio::test]
    async fn notices_follow_each_resource_across_runs() {
        let pool = sqlx::SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::migrate!("./db/metadata/migrations")
            .run(&pool)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO sites (id, location, owner_id, site_type) VALUES ('a', '', '', 'Paid1')",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query(
            "INSERT INTO site_usage
             (site_id, request_count, request_error_count, total_bandwidth, end_time)
             VALUES ('a', 0, 0, 123, '2027-01-01 00:00:00')",
        )
        .execute(&pool)
        .await
        .unwrap();
        let repo = UsageRepo {
            metadata_db_pool: pool,
        };
        let midnight = "2027-01-01T00:00:00Z".parse().unwrap();
        let mut site = repo
            .list_usage_checks(midnight)
            .await
            .unwrap()
            .pop()
            .unwrap();
        assert_eq!(site.month, "2026-12");
        assert_eq!((site.bandwidth, site.current_bandwidth), (123, 0));

        let env = ExecEnv::Dev;
        let limit = site.site_type.get_bandwidth_allowance(env);
        for (percent, data, expected) in [
            (89, 0, vec![]),
            (90, 3687, vec![(Bandwidth, 90), (CustomData, 90)]),
            (99, 4095, vec![]),
            (100, 4096, vec![(Bandwidth, 100), (CustomData, 100)]),
            (101, 8192, vec![]),
            (95, 3800, vec![]),
            (100, 4096, vec![(CustomData, 100)]),
            (100, 0, vec![]),
            (100, 3687, vec![(CustomData, 90)]),
        ] {
            site.bandwidth = limit * percent / 100;
            let mut sent = vec![];
            if update_notices(&mut site, env, Some(data), |_, resource, level| {
                sent.push((resource, level));
                std::future::ready(true)
            })
            .await
            {
                repo.save_notices(&site).await.unwrap();
            }
            assert_eq!(sent, expected);
            site = repo
                .list_usage_checks(midnight)
                .await
                .unwrap()
                .pop()
                .unwrap();
        }

        let next = "2027-01-02T00:00:00Z".parse().unwrap();
        site = repo.list_usage_checks(next).await.unwrap().pop().unwrap();
        assert_eq!(site.bandwidth, 0);
        site.bandwidth = limit;
        assert!(!update_notices(&mut site, env, None, |_, _, _| std::future::ready(false)).await);
        assert!(
            update_notices(&mut site, env, Some(3687), |_, resource, level| {
                assert_eq!((resource, level), (Bandwidth, 100));
                std::future::ready(true)
            })
            .await
        );
        assert_eq!(site.bandwidth_notice_month, "2027-01");
    }
}
