ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN status_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_users_account_status
ON users(account_status);
