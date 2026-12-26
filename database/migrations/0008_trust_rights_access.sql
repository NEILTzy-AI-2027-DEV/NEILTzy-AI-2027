PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS trust_access_grants (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  service_name TEXT NOT NULL,
  grantor TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('official_api_terms','oauth_consent','written_contract','open_license','public_domain_evidence','user_owned_resource','partner_authorization')),
  evidence_ref TEXT NOT NULL,
  actions_json TEXT NOT NULL,
  purposes_json TEXT NOT NULL,
  data_class TEXT NOT NULL CHECK (data_class IN ('public','internal','confidential','restricted')),
  starts_at TEXT,
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('draft','pending_review','active','suspended','revoked','expired')),
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0,1)),
  verified_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revoked_at TEXT,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_trust_grants_owner_status
ON trust_access_grants(owner_user_id, status, updated_at);

CREATE INDEX IF NOT EXISTS idx_trust_grants_resource
ON trust_access_grants(resource_id, status);

CREATE TABLE IF NOT EXISTS trust_asset_records (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  title TEXT NOT NULL,
  rights_holder TEXT NOT NULL,
  rights_basis TEXT NOT NULL CHECK (rights_basis IN ('owned','licensed','open_license','public_domain','third_party_restricted','unknown')),
  provenance_ref TEXT NOT NULL,
  license_id TEXT,
  license_evidence_ref TEXT,
  permitted_uses_json TEXT NOT NULL,
  commercial_use INTEGER NOT NULL DEFAULT 0 CHECK (commercial_use IN (0,1)),
  commercial_use_cleared INTEGER NOT NULL DEFAULT 0 CHECK (commercial_use_cleared IN (0,1)),
  review_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (review_status IN ('pending_review','cleared','restricted','rejected')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_trust_assets_owner
ON trust_asset_records(owner_user_id, updated_at);

CREATE TABLE IF NOT EXISTS trust_governance_audit (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  outcome TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_trust_audit_tenant_created
ON trust_governance_audit(tenant_id, created_at);
