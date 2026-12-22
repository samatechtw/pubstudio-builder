pub const KB: u64 = 1024;
pub const MB: u64 = 1024 * 1024;
pub const GB: u64 = 1024 * 1024 * 1024;
pub const TB: u64 = 1024 * 1024 * 1024 * 1024;

// The first revision still eligible for replay. Zero means no compaction yet.
pub fn operation_floor(revision: i64) -> i64 {
    const RETAINED_REVISIONS: i64 = 1000;
    if revision <= RETAINED_REVISIONS {
        0
    } else {
        revision - RETAINED_REVISIONS + 1
    }
}

#[test]
fn operation_retention_boundary() {
    assert_eq!(operation_floor(1000), 0);
    assert_eq!(operation_floor(1001), 2);
    assert_eq!(operation_floor(2000), 1001);
}
