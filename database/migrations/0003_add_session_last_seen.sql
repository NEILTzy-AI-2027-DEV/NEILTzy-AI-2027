-- Idempotent D1 migration: activity metadata is kept separate from auth sessions.
CREATE TABLE IF NOT EXISTS session_activity (
    session_id TEXT PRIMARY KEY,
    last_seen_at TEXT NOT NULL,
    FOREIGN KEY (session_id)
        REFERENCES sessions(id)
        ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_session_activity_last_seen
ON session_activity(last_seen_at);
