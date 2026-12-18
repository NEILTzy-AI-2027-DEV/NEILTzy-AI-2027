-- Add the display name required by the NEILTzy email registration form.
ALTER TABLE users ADD COLUMN name TEXT NOT NULL DEFAULT '';
