use lib_command_replay::OperationsResponse;

mod hub;
pub mod socket;
pub use hub::CollaborationHub;
pub mod error;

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
