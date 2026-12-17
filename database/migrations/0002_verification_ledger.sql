-- NEILTzy AI Verification Ledger


-- Durable CI verification ledger: one immutable record per GitHub Actions attempt.
CREATE TABLE IF NOT EXISTS verification_runs (
  id TEXT PRIMARY KEY,
  commit_sha TEXT NOT NULL,
  branch TEXT NOT NULL,
  workflow_name TEXT NOT NULL,
  workflow_run_id TEXT NOT NULL,
  run_attempt INTEGER NOT NULL DEFAULT 1,
  event_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('passed','failed','error')),
  total_tests INTEGER NOT NULL DEFAULT 0,
  passed_tests INTEGER NOT NULL DEFAULT 0,
  failed_tests INTEGER NOT NULL DEFAULT 0,
  skipped_tests INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  node_version TEXT NOT NULL DEFAULT '',
  runner_os TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  report_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_verification_commit
ON verification_runs(commit_sha, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_status
ON verification_runs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_created
ON verification_runs(created_at DESC);
