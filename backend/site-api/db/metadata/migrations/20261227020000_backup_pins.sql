-- Keep existing pins and prevent a stale confirmation from targeting a reused ID.
CREATE TABLE backups_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    pinned BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO backups_new (id, site_id, url, created_at, updated_at, pinned)
SELECT id, site_id, url, created_at, updated_at, COALESCE(pinned, FALSE) FROM backups;

DROP TABLE backups;
ALTER TABLE backups_new RENAME TO backups;
CREATE INDEX backups_site_pinned ON backups (site_id, pinned, created_at);
