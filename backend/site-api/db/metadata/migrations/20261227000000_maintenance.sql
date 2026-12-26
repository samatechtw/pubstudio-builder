-- The dev reset recreates site tables while keeping the server status.
CREATE TABLE IF NOT EXISTS maintenance (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    status TEXT NOT NULL CHECK (status IN ('None', 'Readonly', 'Shutdown'))
);
INSERT OR IGNORE INTO maintenance (id, status) VALUES (1, 'None');
