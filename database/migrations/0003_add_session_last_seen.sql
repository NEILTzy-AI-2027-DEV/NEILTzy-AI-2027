-- Track the most recent authenticated activity for each application session.
ALTER TABLE sessions ADD COLUMN last_seen_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_sessions_last_seen ON sessions(last_seen_at);
