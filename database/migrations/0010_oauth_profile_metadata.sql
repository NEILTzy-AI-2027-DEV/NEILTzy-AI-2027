ALTER TABLE user_identities ADD COLUMN provider_username TEXT;
ALTER TABLE user_identities ADD COLUMN provider_display_name TEXT;
ALTER TABLE user_identities ADD COLUMN provider_avatar_url TEXT;
ALTER TABLE user_identities ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1));
ALTER TABLE user_identities ADD COLUMN email_verified_at TEXT;
