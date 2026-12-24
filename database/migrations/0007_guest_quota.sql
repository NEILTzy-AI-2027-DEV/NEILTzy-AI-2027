CREATE TABLE IF NOT EXISTS guest_quotas (
  guest_hash TEXT PRIMARY KEY,
  messages_used INTEGER NOT NULL DEFAULT 0 CHECK (messages_used >= 0 AND messages_used <= 10),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_quotas_updated_at
  ON guest_quotas(updated_at);
