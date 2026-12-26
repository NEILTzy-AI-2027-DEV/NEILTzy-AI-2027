+CREATE TABLE IF NOT EXISTS user_identity_profiles (
+  provider TEXT NOT NULL,
+  provider_subject TEXT NOT NULL,
+  user_id TEXT NOT NULL,
+  provider_username TEXT,
+  provider_display_name TEXT,
+  provider_avatar_url TEXT,
+  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
+  email_verified_at TEXT,
+  updated_at TEXT NOT NULL,
+  PRIMARY KEY (provider, provider_subject),
+  FOREIGN KEY (provider, provider_subject)
+    REFERENCES user_identities(provider, provider_subject) ON DELETE CASCADE,
+  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
+);
+
+CREATE INDEX IF NOT EXISTS idx_user_identity_profiles_user
+  ON user_identity_profiles(user_id);