use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize, sqlx::Type, strum::Display)]
pub enum MaintenanceStatus {
    None,
    Readonly,
    Shutdown,
}

#[derive(Deserialize, Serialize)]
pub struct Maintenance {
    pub status: MaintenanceStatus,
}

impl MaintenanceStatus {
    pub fn rejection(self, read: bool) -> Option<Response> {
        if self == Self::Shutdown || (self == Self::Readonly && !read) {
            Some(
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    Json(Maintenance { status: self }),
                )
                    .into_response(),
            )
        } else {
            None
        }
    }
}
