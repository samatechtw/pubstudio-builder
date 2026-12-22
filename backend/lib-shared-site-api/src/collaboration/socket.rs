//! Shared authenticated WebSocket transport; storage and authorization stay with each API.
use super::hub::CollaborationSubscription;
use crate::error::api_error::ApiError;
use axum::extract::ws::{Message, WebSocket};
use lib_command_replay::{
    CollaborationClientMessage, CollaborationServerMessage, OperationsResponse,
};
use lib_shared_types::shared::user::RequestUser;
use std::{future::Future, time::Duration};
use tokio::{
    sync::broadcast,
    time::{interval, timeout},
};

pub const MAX_CLIENT_MESSAGE_BYTES: usize = 16 * 1024;

pub async fn read_authentication(socket: &mut WebSocket) -> Option<(String, i64)> {
    let auth = timeout(Duration::from_secs(10), socket.recv()).await;
    let (token, after_revision) = match auth {
        Ok(Some(Ok(Message::Text(text)))) => {
            match serde_json::from_str::<CollaborationClientMessage>(text.as_str()) {
                Ok(CollaborationClientMessage::Authenticate {
                    token,
                    after_revision,
                    reconnect,
                }) => {
                    tracing::debug!(reconnect, "collaboration socket authentication attempt");
                    (token, after_revision.max(0))
                }
                Err(_) => {
                    close_with_error(socket, "InvalidMessage", "authenticate first").await;
                    return None;
                }
            }
        }
        _ => {
            close_with_error(socket, "AuthenticationTimeout", "authenticate first").await;
            return None;
        }
    };

    Some((token, after_revision))
}

pub async fn close_auth_error(socket: &mut WebSocket, error: ApiError) {
    // A verification outage should not block retries with an otherwise valid token.
    if error.status.is_server_error() {
        close_with_error(socket, "CollaborationUnavailable", "session check failed").await;
    } else {
        close_with_error(socket, "InvalidAuth", "authentication failed").await;
    }
}

pub async fn serve<F, Fut, E, Check>(
    mut socket: WebSocket,
    mut receiver: CollaborationSubscription,
    after_revision: i64,
    check_session: impl Fn() -> Check,
    load: F,
) where
    Check: Future<Output = Result<RequestUser, ApiError>>,
    F: Fn(i64) -> Fut,
    Fut: Future<Output = Result<OperationsResponse, E>>,
{
    let response = match load(after_revision).await {
        Ok(response) => response,
        Err(_) => {
            close_with_error(&mut socket, "CollaborationUnavailable", "catch-up failed").await;
            return;
        }
    };
    if !send_message(
        &mut socket,
        &CollaborationServerMessage::Authenticated {
            current_revision: response.current_revision,
            operation_floor: response.operation_floor,
            content_updated_at: response.content_updated_at,
        },
    )
    .await
    {
        return;
    }
    let Some(mut last_revision) = send_catchup(&mut socket, response).await else {
        return;
    };

    let mut heartbeat = interval(Duration::from_secs(25));
    heartbeat.tick().await;
    loop {
        tokio::select! {
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => return,
                // Pings are answered by axum; nothing else is expected after authentication
                Some(Ok(_)) => {}
            },
            event = receiver.recv() => match event {
                Ok(CollaborationServerMessage::Operation { operation, content_updated_at: updated_at }) => {
                    if operation.revision <= last_revision { continue; }
                    if operation.revision != last_revision + 1 {
                        let Ok(response) = load(last_revision).await else { return; };
                        let Some(revision) = send_catchup(&mut socket, response).await else { return; };
                        last_revision = revision;
                        continue;
                    }
                    last_revision = operation.revision;
                    if !send_message(&mut socket, &CollaborationServerMessage::Operation {
                        operation,
                        content_updated_at: updated_at,
                    }).await { return; }
                }
                Ok(CollaborationServerMessage::SnapshotReset { revision, operation_floor, content_updated_at: updated_at }) => {
                    last_revision = revision;
                    if !send_message(&mut socket, &CollaborationServerMessage::SnapshotReset {
                        revision,
                        operation_floor,
                        content_updated_at: updated_at,
                    }).await { return; }
                }
                Ok(CollaborationServerMessage::Revision { current_revision, .. }) if current_revision <= last_revision => {}
                Ok(CollaborationServerMessage::Revision { .. }) | Err(broadcast::error::RecvError::Lagged(_)) => {
                    let Ok(response) = load(last_revision).await else { return; };
                    let Some(revision) = send_catchup(&mut socket, response).await else { return; };
                    last_revision = revision;
                }
                Ok(_) => {}
                Err(broadcast::error::RecvError::Closed) => return,
            },
            _ = heartbeat.tick() => {
                if let Err(error) = check_session().await {
                    close_auth_error(&mut socket, error).await;
                    return;
                }
                let Ok(response) = load(last_revision).await else { return; };
                let Some(revision) = send_catchup(&mut socket, response).await else { return; };
                last_revision = revision;
            }
        }
    }
}

async fn send_catchup(socket: &mut WebSocket, response: OperationsResponse) -> Option<i64> {
    if response.snapshot_required {
        send_message(
            socket,
            &CollaborationServerMessage::SnapshotReset {
                revision: response.current_revision,
                operation_floor: response.operation_floor,
                content_updated_at: response.content_updated_at,
            },
        )
        .await
        .then_some(response.current_revision)
    } else {
        for operation in response.operations {
            if !send_message(
                socket,
                &CollaborationServerMessage::Operation {
                    operation,
                    content_updated_at: response.content_updated_at,
                },
            )
            .await
            {
                return None;
            }
        }
        send_message(
            socket,
            &CollaborationServerMessage::Revision {
                current_revision: response.current_revision,
                operation_floor: response.operation_floor,
                content_updated_at: response.content_updated_at,
            },
        )
        .await
        .then_some(response.current_revision)
    }
}

pub async fn close_with_error(socket: &mut WebSocket, code: &str, message: &str) {
    let _ = send_message(
        socket,
        &CollaborationServerMessage::Error {
            code: code.into(),
            message: message.into(),
        },
    )
    .await;
    let _ = timeout(Duration::from_secs(10), socket.send(Message::Close(None))).await;
}

async fn send_message(socket: &mut WebSocket, message: &CollaborationServerMessage) -> bool {
    let Ok(text) = serde_json::to_string(message) else {
        return false;
    };
    matches!(
        timeout(
            Duration::from_secs(10),
            socket.send(Message::Text(text.into()))
        )
        .await,
        Ok(Ok(()))
    )
}
