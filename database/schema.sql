
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user
ON sessions(user_id);

CREATE INDEX IF NOT EXISTS idx_sessions_expiry
ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS memories (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_memories_user
ON memories(user_id, created_at);

CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id)
        REFERENCES conversations(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation
ON messages(conversation_id, created_at);


-- Permissioned tool execution audit trail. No secrets or raw credentials are stored here.
CREATE TABLE IF NOT EXISTS tool_audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    tool_name TEXT NOT NULL,
    outcome TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_tool_audit_created
ON tool_audit_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_tool_audit_user
ON tool_audit_logs(user_id, created_at);


-- Supervised self-improvement proposals, immutable version snapshots, and evaluations.
CREATE TABLE IF NOT EXISTS improvement_proposals (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  observed_weakness TEXT NOT NULL,
  expected_benefit TEXT NOT NULL,
  smallest_safe_change TEXT NOT NULL,
  acceptance_tests_json TEXT NOT NULL,
  rollback_plan TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending_approval','approved','rejected','implemented','verified','rolled_back')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_improvement_owner_updated
ON improvement_proposals(owner_user_id, updated_at);

CREATE TABLE IF NOT EXISTS improvement_proposal_versions (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(proposal_id, version),
  FOREIGN KEY (proposal_id) REFERENCES improvement_proposals(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_improvement_versions_proposal
ON improvement_proposal_versions(proposal_id, version DESC);

CREATE TABLE IF NOT EXISTS improvement_evaluations (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  passed INTEGER NOT NULL CHECK (passed IN (0,1)),
  score INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  evaluator_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (proposal_id) REFERENCES improvement_proposals(id) ON DELETE CASCADE,
  FOREIGN KEY (evaluator_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_improvement_eval_proposal
ON improvement_evaluations(proposal_id, created_at DESC);

-- Operational monitoring. Details must never contain credentials or raw uploaded media.
CREATE TABLE IF NOT EXISTS operational_events (
  id TEXT PRIMARY KEY,
  severity TEXT NOT NULL,
  event_type TEXT NOT NULL,
  user_id TEXT,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_operational_events_time
ON operational_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_operational_events_type
ON operational_events(event_type, created_at DESC);


CREATE TABLE IF NOT EXISTS improvement_transition_evidence (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  transition_status TEXT NOT NULL,
  evidence_json TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (proposal_id) REFERENCES improvement_proposals(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_improvement_evidence_proposal
ON improvement_transition_evidence(proposal_id, version DESC);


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


-- Short-lived, single-use tickets issued only after Google identity verification.
CREATE TABLE IF NOT EXISTS pending_google_registrations (
  ticket_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_google_expiry
ON pending_google_registrations(expires_at);
