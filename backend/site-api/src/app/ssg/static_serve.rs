use axum::http::{header, HeaderMap};
use lib_shared_site_api::util::static_page::{matches_etag, page_etag};
use lib_shared_site_api::{db::db_error::DbError, error::api_error::ApiError};
use lib_shared_types::dto::site_api::ssg_dto::StaticPageViewModel;
use lib_shared_types::entity::site_api::static_page_entity::StaticPageEntity;
use tracing::error;

use crate::{
    api_context::ApiContext,
    db::db_cache_layer::{get_metadata_from_cache_or_repo, get_site_from_cache_or_repo},
};

// '/about/' -> '/about', '' -> '/'
pub fn normalize_route(path: &str) -> String {
    let trimmed = path.trim_end_matches('/');
    if trimmed.is_empty() {
        "/".into()
    } else {
        trimmed.into()
    }
}

// Look up an SSG page for the current published site. Returns None when the site is
// disabled/unpublished, no page was generated for the route, or the stored page is stale.
pub async fn get_fresh_static_page(
    context: &ApiContext,
    site_id: &str,
    path: &str,
    lang: &str,
) -> Result<Option<StaticPageEntity>, ApiError> {
    let metadata = get_metadata_from_cache_or_repo(context, site_id).await?;
    if metadata.disabled {
        return Ok(None);
    }
    let site = get_site_from_cache_or_repo(context, site_id).await?.site;
    if !site.published {
        return Ok(None);
    }
    let route = normalize_route(path);
    let page = match context
        .site_repo
        .get_static_page(site_id, &route, lang)
        .await
    {
        Ok(page) => page,
        // No row route is a normal miss, anything else is a real DB failure to be reported
        Err(DbError::SqlxError(sqlx::Error::RowNotFound)) | Err(DbError::EntityNotFound()) => {
            return Ok(None);
        }
        Err(e) => {
            error!(
                "static page lookup failed for site {} route {}: {}",
                site_id, route, e
            );
            return Ok(None);
        }
    };
    if page.content_updated_at != site.content_updated_at {
        return Ok(None);
    }
    Ok(Some(page))
}

// Match the first preferred browser language, then its base language and the default.
fn language(headers: &HeaderMap) -> String {
    headers
        .get(header::ACCEPT_LANGUAGE)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split([',', ';']).next())
        .map(str::trim)
        .filter(|v| {
            v.len() <= 35
                && v.bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
        })
        .unwrap_or_default()
        .to_ascii_lowercase()
}

// Resolve the static page served for a request path, with usage tracking for bandwidth
// and view count. Used by both the site-api serve path and the static_pages endpoint
// that platform-api proxies, so usage is counted no matter which server fields the request.
pub async fn serve_static_page(
    context: &ApiContext,
    site_id: &str,
    path: &str,
    headers: &HeaderMap,
) -> Result<Option<StaticPageViewModel>, ApiError> {
    let lang = language(headers);
    if !path.starts_with('/') {
        return Ok(None);
    }
    let mut not_found = false;
    let mut page = get_fresh_static_page(context, site_id, path, &lang).await?;
    if page.is_none() {
        page = get_fresh_static_page(context, site_id, "/not-found", &lang).await?;
        not_found = true;
    }
    let Some(mut page) = page else {
        return Ok(None);
    };

    let metadata = get_metadata_from_cache_or_repo(context, site_id).await?;
    let etag = page_etag(&page.body);
    // Revalidations count as views with zero body bytes on both serving paths.
    if !not_found && matches_etag(headers, &etag) {
        page.body.clear();
    }
    let size = page.body.len() as u64;
    context
        .cache
        .check_bandwidth_exceeded(site_id, size, metadata.site_type)
        .await?;
    if let Some(_guard) = context.allow_writes().await {
        context
            .cache
            .increase_view_count(site_id, size, metadata.site_type)
            .await;
    }

    Ok(Some(StaticPageViewModel {
        route: page.route,
        body: page.body,
        content_type: page.content_type,
        etag,
    }))
}
