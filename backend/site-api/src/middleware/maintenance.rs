use axum::{
    extract::{OriginalUri, Request, State},
    http::{Method, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
    Json,
};
use serde::{Deserialize, Serialize};

use crate::api_context::ApiContext;

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize, sqlx::Type)]
pub enum MaintenanceStatus {
    None,
    Readonly,
    Shutdown,
}

#[derive(Deserialize, Serialize)]
pub struct Maintenance {
    pub status: MaintenanceStatus,
}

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
    if *status == MaintenanceStatus::Shutdown || (*status == MaintenanceStatus::Readonly && !read) {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(Maintenance { status: *status }),
        )
            .into_response();
    }
    // Drain writes before changing modes. Reads guard their own usage updates.
    if read {
        drop(status);
    }
    next.run(request).await
}
