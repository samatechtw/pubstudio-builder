use axum::{http::StatusCode, response::Response};
use lib_command_replay::OperationsResponse;
use lib_shared_types::constants::operation_floor;

mod hub;
pub mod socket;
pub use hub::CollaborationHub;
pub mod error;

pub fn log_batch<T>(
    started: std::time::Instant,
    command_count: usize,
    result: &Result<T, Response>,
) {
    let conflict = matches!(result, Err(response) if response.status() == StatusCode::CONFLICT);
    tracing::info!(
        command_count,
        conflict,
        elapsed_ms = started.elapsed().as_millis() as u64,
        "collaboration batch"
    );
}

// Once a batch id has been evicted, reject retries based on that old snapshot.
pub fn validate_base_revision(base: i64, current: i64) -> Result<(), Response> {
    if base < 0 || base > current || base < operation_floor(current) - 1 {
        return Err(error::collaboration_error(
            StatusCode::CONFLICT,
            "CollaborationConflict",
            "base_revision is outside the retained revision range",
            None,
        ));
    }
    Ok(())
}

// HTTP and WebSocket clients must both reload if the log cannot reach the latest revision.
pub fn check_catchup(after_revision: i64, mut response: OperationsResponse) -> OperationsResponse {
    if requires_snapshot(after_revision.max(0), &response) {
        response.snapshot_required = true;
        response.operations.clear();
    }
    response
}

fn requires_snapshot(after_revision: i64, response: &OperationsResponse) -> bool {
    response.snapshot_required
        || response.operation_floor > after_revision.saturating_add(1)
        || response.current_revision < after_revision
        || response
            .operations
            .last()
            .map_or(after_revision, |op| op.revision)
            != response.current_revision
        || response
            .operations
            .iter()
            .enumerate()
            .any(|(index, operation)| {
                operation.revision
                    != after_revision
                        .saturating_add(1)
                        .saturating_add(index as i64)
            })
}

#[cfg(test)]
mod tests {
    use super::*;
    use lib_command_replay::AcceptedOperation;

    fn response(revision: i64, revisions: &[i64]) -> OperationsResponse {
        OperationsResponse {
            current_revision: revision,
            operation_floor: 0,
            content_updated_at: 0,
            snapshot_required: false,
            operations: revisions
                .iter()
                .map(|revision| AcceptedOperation {
                    revision: *revision,
                    protocol_version: 1,
                    batch_id: revision.to_string(),
                    client_id: "test".into(),
                    base_revision: revision - 1,
                    commands: vec![],
                    author_id: None,
                    created_at: "".into(),
                })
                .collect(),
        }
    }

    #[test]
    fn rejects_evicted_retries_but_accepts_the_oldest_replayable_base() {
        assert!(validate_base_revision(0, 1000).is_ok());
        assert!(validate_base_revision(0, 1001).is_err());
        assert!(validate_base_revision(1, 1001).is_ok());
        assert!(validate_base_revision(1002, 1001).is_err());
    }

    #[test]
    fn catchup_requires_a_complete_contiguous_log() {
        assert!(!requires_snapshot(0, &response(2, &[1, 2])));
        assert!(!requires_snapshot(2, &response(2, &[])));
        assert!(requires_snapshot(0, &response(3, &[1, 2])));
        assert!(requires_snapshot(0, &response(3, &[1, 3])));
        assert!(requires_snapshot(2, &response(1, &[])));
        assert!(requires_snapshot(i64::MAX, &response(0, &[])));
        assert!(!requires_snapshot(i64::MAX, &response(i64::MAX, &[])));
        let mut compacted = response(2, &[1, 2]);
        compacted.operation_floor = 2;
        assert!(requires_snapshot(0, &compacted));
        compacted.operation_floor = 0;
        compacted.snapshot_required = true;
        assert!(requires_snapshot(0, &compacted));
    }
}
