CREATE TABLE IF NOT EXISTS feedback_submissions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  ai_reply TEXT NOT NULL,
  ai_status TEXT NOT NULL DEFAULT 'fallback',
  email_status TEXT NOT NULL DEFAULT 'not_configured',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_created
ON feedback_submissions(created_at);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_email
ON feedback_submissions(email, created_at);
