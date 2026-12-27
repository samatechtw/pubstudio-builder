use crate::api_context::ApiContext;
use axum::{
    extract::{OriginalUri, Request, State},
    http::Method,
    middleware::Next,
    response::Response,
};

pub async fn enforce_maintenance(
    State(context): State<ApiContext>,
    OriginalUri(uri): OriginalUri,
    request: Request,
    next: Next,
) -> Response {
    let path = uri.path();
    if path == "/api/healthz" || path.starts_with("/api/admin/actions/") {
        return next.run(request).await;
    }

    let read = matches!(*request.method(), Method::GET | Method::HEAD)
        && !matches!(
            path,
            "/api/actions/persist-usage" | "/api/actions/reset-cache"
        );
    let status = context.maintenance.read().await;
    if let Some(response) = status.rejection(read) {
        return response;
    }
    // Drain writes before changing modes. Reads guard their own usage updates.
    if read {
        drop(status);
    }
    next.run(request).await
}
