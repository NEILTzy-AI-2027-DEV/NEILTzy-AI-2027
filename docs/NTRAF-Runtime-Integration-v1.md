# NTRAF Runtime Integration — v1

## What is now executable

This change adds an authenticated, user-scoped governance API and durable D1 register schema.

### Endpoints

All endpoints require the existing server-side session middleware and are rate-limited by the Worker router.

- `GET /api/trust` — list only the authenticated user's access-grant submissions and asset records.
- `POST /api/trust/grants` — submit a service permission record for independent review.
- `POST /api/trust/assets` — register an asset and its claimed provenance/rights basis for review.
- `POST /api/trust/grants/{uuid}/revoke` — revoke a grant owned by the authenticated user.

The API derives the owner and tenant from `requireUser()`'s authenticated `userId`. It does not accept owner IDs, tenant IDs, verifier IDs, active status, or verification booleans from the request body.

### Fail-closed behavior

- Newly submitted grants are always `pending_review` and `verified=0`, regardless of client-supplied fields.
- The user-facing API cannot activate, verify, or approve grants.
- Grant requests require an explicit action allowlist, purpose, data class, evidence reference, source type, and finite future expiry.
- OAuth wildcard scopes are rejected.
- Asset records remain `pending_review`; client input cannot clear commercial-use rights.
- Records are tenant/user scoped in every list and revoke query.
- Submission and audit rows are written in a D1 batch.
- Secrets and OAuth token values are never accepted or returned by this API.

### D1 migration

Apply `database/migrations/0008_trust_rights_access.sql` only after reviewing the migration plan and confirming the current remote schema. The migration creates:
- `trust_access_grants`
- `trust_asset_records`
- `trust_governance_audit`

The repository has two different migrations numbered 0007, so migration execution must use an explicit ordered manifest or migration ledger. Do not run migrations by guessing filename order, and do not run this migration against production without approval and a verified backup.

### Relationship to real provider access

This register records permission evidence; it does not itself create network access. Real access must be implemented by each provider-specific connector. The existing Google Drive connector is a separate OAuth integration with consent, PKCE, encrypted token storage, and provider API calls. It must be independently reviewed before being treated as a verified NTRAF integration.

### What is still intentionally not enabled

- No administrator verification/approval endpoint exists because the repository audit has not established a trustworthy role/MFA/independent-approver source.
- No user can self-approve a grant or certify ownership of an asset.
- No universal web crawler, private-site access, credential collection, or bypass capability is added.
- No production D1 migration, deployment, external certification, or provider partnership is claimed.

## Next production gates

1. Establish a server-side reviewer role from trusted identity records and MFA, including separation of duties.
2. Store evidence in an access-controlled object store with digest, retention, access log, and revocation metadata.
3. Implement a migration ledger and test migration ordering on a disposable D1 database.
4. Connect connector dispatch to the grant evaluator, with live revocation/expiry checks before each protected operation.
5. Add provider-specific OAuth/API adapters with exact scopes, token rotation, issuer/audience validation, redirect allowlists, and revocation.
6. Persist append-only audit events to a separately protected sink and test tamper evidence.
7. Run full tests, security review, privacy/legal review, and external assurance before production rollout.

## Internal assurance grading

`src/platform/assurance-score.js` calculates an evidence-weighted internal engineering maturity score across identity, authorization, secrets, network, privacy, audit, supply chain, incident recovery, model governance, rights/partnerships, and independent assessment.

- Missing or stale evidence earns zero points.
- Critical control gaps block A/S.
- Internal grade A requires a complete control set, fresh evidence, tested critical controls, and at least 85 points.
- Internal grade S additionally requires at least 95 points, independently verified critical controls, and a recorded independent assessment with scope and assessor distinct from the system owner.
- The output always states `externalCertification: false`.

This is a readiness instrument for prioritizing remediation and preparing for an independent audit. It does not award an external qualification and must not be marketed as one.
