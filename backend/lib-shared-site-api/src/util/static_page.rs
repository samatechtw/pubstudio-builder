use axum::{
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use lib_shared_types::dto::site_api::ssg_dto::StaticPageViewModel;
use std::hash::{DefaultHasher, Hash, Hasher};

pub fn page_etag(body: &str) -> String {
    let mut hash = DefaultHasher::new();
    body.hash(&mut hash);
    format!("W/\"{:x}\"", hash.finish())
}

pub fn matches_etag(headers: &HeaderMap, etag: &str) -> bool {
    !etag.is_empty()
        && headers
            .get_all(header::IF_NONE_MATCH)
            .iter()
            .filter_map(|v| v.to_str().ok())
            .flat_map(|v| v.split(','))
            .map(str::trim)
            .any(|v| v == "*" || v.trim_start_matches("W/") == etag.trim_start_matches("W/"))
}

pub fn response(page: StaticPageViewModel, path: &str, headers: &HeaderMap) -> Response {
    let status = if page.route == "/not-found" && path.trim_end_matches('/') != "/not-found" {
        StatusCode::NOT_FOUND
    } else if matches_etag(headers, &page.etag) {
        StatusCode::NOT_MODIFIED
    } else {
        StatusCode::OK
    };
    let body = if status == StatusCode::NOT_MODIFIED {
        String::new()
    } else {
        page.body
    };
    (
        status,
        [
            (header::CONTENT_TYPE, page.content_type),
            (header::ETAG, page.etag),
            (header::CACHE_CONTROL, "private, no-cache".into()),
            (header::VARY, "Accept-Language".into()),
        ],
        body,
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn revalidate_only_matching_successful_pages() {
        let page = |body: &str| StaticPageViewModel {
            route: "/not-found".into(),
            body: body.into(),
            content_type: "text/html".into(),
            etag: page_etag(body),
        };
        let mut headers = HeaderMap::new();
        headers.insert(
            header::IF_NONE_MATCH,
            format!("\"old\", {}", page_etag("hello")).parse().unwrap(),
        );
        let cached = response(page("hello"), "/not-found", &headers);
        assert_eq!(cached.status(), StatusCode::NOT_MODIFIED);
        assert_eq!(cached.headers()[header::VARY], "Accept-Language");
        assert_eq!(
            response(page("new"), "/not-found", &headers).status(),
            StatusCode::OK
        );
        assert_eq!(
            response(page("hello"), "/missing", &headers).status(),
            StatusCode::NOT_FOUND
        );
    }
}
