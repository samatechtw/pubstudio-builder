pub mod backup_all;
pub mod backup_sites;
pub mod create_backup;
pub mod delete_backup;
pub mod helpers;
pub mod list_backups;
pub mod restore_backup;
pub mod set_backup_pin;

use std::{
    collections::HashMap,
    sync::{Arc, Weak},
};
use tokio::sync::{Mutex, OwnedMutexGuard};

// Keep R2 operations and their metadata changes together for each site.
#[derive(Default)]
pub struct BackupLocks(Mutex<HashMap<String, Weak<Mutex<()>>>>);

impl BackupLocks {
    pub async fn lock(&self, site_id: &str) -> OwnedMutexGuard<()> {
        let mut locks = self.0.lock().await;
        locks.retain(|_, lock| lock.strong_count() > 0);
        let lock = locks
            .get(site_id)
            .and_then(Weak::upgrade)
            .unwrap_or_default();
        locks.insert(site_id.to_owned(), Arc::downgrade(&lock));
        drop(locks);
        lock.lock_owned().await
    }
}
