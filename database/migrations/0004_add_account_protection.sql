ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN status_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_users_account_status
ON users(account_status);

CREATE TABLE IF NOT EXISTS account_security_events (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  target_user_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_account_security_events_target
ON account_security_events(target_user_id, created_at);
