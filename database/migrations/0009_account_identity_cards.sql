+CREATE TABLE IF NOT EXISTS account_identity_cards (
+  user_id TEXT PRIMARY KEY,
+  card_serial TEXT NOT NULL UNIQUE,
+  verification_fingerprint TEXT NOT NULL UNIQUE,
+  issued_at TEXT NOT NULL,
+  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
+  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
+);
+
+CREATE INDEX IF NOT EXISTS idx_account_identity_cards_status
+  ON account_identity_cards(status);