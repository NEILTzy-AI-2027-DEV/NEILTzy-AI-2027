# NEILTzy AI 2027 — Whole-Platform Security & Product Foundation

Status: baseline plan and audit register. This document does not claim that any unchecked control is implemented or production-verified.

## Mission

Build on the existing NEILTzy AI application without replacing its authentication, Worker, D1 schema, migrations, routes, or dashboard. Every feature must be backed by server-side authorization, tenant isolation, privacy controls, operational monitoring, and repeatable tests.

## System-wide audit format

Use this record for every control:
- **Scope / component**
- **Current implementation evidence** (file, route, binding, migration, or test)
- **Threat / failure mode**
- **Required control**
- **Automated test**
- **Production verification**
- **Status:** NOT REVIEWED / GAP FOUND / IMPLEMENTED-UNTESTED / TEST PASSED / PRODUCTION VERIFIED
- **Owner / follow-up**

Never mark a control passed based only on a visual UI check or a successful build.

## Whole-website coverage register

| Area | Included scope | Required security and product outcome | Initial status |
|---|---|---|---|
| Public website | `public/index.html`, `public/style.css`, assets, robots/sitemap | Safe public content, no secrets in bundles, secure navigation and headers | NOT REVIEWED |
| Authentication | Google/GitHub OAuth, email/password, CAPTCHA, callback/state/nonce | Provider identity verified server-side; state/nonce checked; safe account linking; no auth bypass | PARTLY REVIEWED; E2E PENDING |
| Sessions | Session creation, hashing, expiry, heartbeat, logout, revocation | Opaque tokens, secure storage, expiry/revocation, CSRF-safe cookie migration plan | PARTLY REVIEWED |
| User identity/profile | `/api/auth`, profile UI, avatar, account settings | Server-verified identity; safe profile update validation; no trust in client-supplied user IDs | GAP REVIEW REQUIRED |
| Roles / developer access | Developer Center, admin routes, role checks | Server-enforced least privilege; step-up auth for sensitive actions; audited admin actions | NOT REVIEWED |
| Dashboard shell | Overview, sidebar, mobile menu, avatar, settings, language | All controls functional, keyboard/mobile accessible, no hidden broken placeholder | PARTLY REVIEWED |
| Projects & Files | Project CRUD, upload/download, file metadata | Persistent per-user ownership; private object storage; size/type validation; malware/content checks as appropriate; signed short-lived access | NOT IMPLEMENTED / DESIGN REQUIRED |
| Developer Center / API keys | Create, reveal once, rotate, revoke, scopes, usage | Store only hashed API-key verifiers; show secret once; scoped keys, rate limits, audit events; never expose provider secrets | NOT IMPLEMENTED / DESIGN REQUIRED |
| History | Conversations list, search, pagination, cross-device sync | D1-backed account-scoped history; server-derived owner; retention/export/delete controls | PARTLY IMPLEMENTED; E2E PENDING |
| Messages & conversations | `/api/chat`, `/api/conversations`, `/api/messages` | Every read/write/delete checks ownership; IDOR tests; bounded payloads; safe errors | PARTLY REVIEWED; IDOR TESTS REQUIRED |
| Memory & preferences | `/api/memory`, user settings, local state | Explicit consent, user controls, account isolation, retention/deletion semantics | NOT REVIEWED |
| AI gateway/providers | Cloudflare AI, Gemini, OpenAI, fallback/provider health | Provider keys server-only; quotas and abuse controls; timeout/circuit breaker; minimize prompt/data exposure | NOT REVIEWED |
| AI tools / execution | browser, code, calculator, search, documents | Tool allowlists, input validation, execution isolation, SSRF protections, resource ceilings, no arbitrary shell or secret exfiltration | NOT REVIEWED |
| Governance / quotas | consent, policy, token/quota managers | Enforce consent and limits server-side; prevent guest/user quota bypass | NOT REVIEWED |
| Middleware / perimeter | auth, CORS, rate limiting, security headers, request size | Fail closed; origin policy; per-route limits; abuse throttling; CSP assessed in report-only before enforcement | PARTLY REVIEWED |
| Data / D1 | schema and migrations 0001–0006 | Preserve migrations; least-privilege access patterns; ownership constraints; indexes; migration/rollback verification | REVIEW REQUIRED |
| Storage / backups | D1, future object storage, exports/backups | Private-by-default storage; encrypted independent backups; retention; restore drills and recovery objectives | NOT VERIFIED |
| Monitoring / audit | logs, health/performance, audit trail | Structured redacted events; alert on auth/permission anomalies; no passwords, bearer tokens, prompts or private message bodies in logs | FILES EXIST; EFFECTIVENESS UNVERIFIED |
| Integrations / configuration | Cloudflare, Supabase, OAuth, external APIs | Distinguish public identifiers from secrets; validate redirect/origin config; secrets only in Worker/GitHub secret stores | REVIEW REQUIRED |
| Deployment / CI | GitHub Actions, Wrangler, production Worker | Protected deployment path; tests before deploy; secret hygiene; artifact and rollback traceability | PARTLY REVIEWED |
| Localization | language selector and UI strings | Real locale switching, safe fallback, persisted preference per account/device | GAP CONFIRMED |
| Privacy / research | telemetry and public security research | Data minimization; purpose limitation; consent/legal basis where required; aggregated/de-identified outputs; no default access to private conversations | POLICY + TECHNICAL REVIEW REQUIRED |
| Resilience / recovery | retry, timeout, circuit breaker, incident response | Graceful failure, rate controls, incident playbook, backup restoration and rollback drills | NOT REVIEWED |

## Dashboard module delivery plan

### A. Projects & Files
1. Inventory existing UI and API before adding routes.
2. Define D1 metadata tables and migration only after ownership/retention design review.
3. Use private object storage (for example, private Cloudflare R2 bucket) for file bytes; do not expose bucket publicly.
4. Enforce authenticated user ownership on every create/list/read/download/update/delete operation.
5. Validate upload size, extension, MIME and file signature; generate opaque object keys; prevent path traversal.
6. Use short-lived signed download access or authenticated Worker streaming.
7. Test cross-account access, oversized files, spoofed MIME, traversal, deletion and restore.

### B. Developer Center / API keys
1. Developer role is assigned and checked on the server, never from localStorage or a UI flag.
2. API keys are high-entropy, shown once, stored as one-way hashes/verifiers, scoped, rate-limited, revocable and expiry-capable.
3. Keep Gemini/OpenAI/Cloudflare provider secrets separate from user-created API keys.
4. Record create/rotate/revoke/use metadata without recording raw keys or request secrets.
5. Require step-up authentication for key creation, rotation and sensitive admin actions.
6. Test scope escalation, revoked keys, brute force, key leakage in logs, and user-to-user isolation.

### C. History synchronization
1. D1 remains the source of truth for conversation/message history.
2. Derive owner ID from the verified session; ignore client-supplied owner IDs.
3. Add cursor pagination and bounded search; no unbounded history dumps.
4. Provide user-controlled export and deletion with clear retention behavior.
5. Test same-account multi-device sync and cross-account IDOR denial.

### D. Admin Mode
1. Replace preview-only affordances only after defining explicit server-side roles and permissions.
2. Default-deny all admin APIs; verify role on every request.
3. Separate operational metadata from user content. Prefer aggregate counts and redacted event summaries.
4. Sensitive actions require confirmation, step-up authentication, reason capture and immutable audit events.
5. No blanket browsing of private user conversations. Any exceptional access requires a documented lawful basis, narrow scope, approval, time limit and audit.
6. Test normal-user denial, privilege escalation, role revocation and audit completeness.

### E. Language settings
1. Implement a finite locale allowlist (initially Indonesian and English if translations exist).
2. Persist preference without treating it as authorization data.
3. Apply consistently across login, dashboard, errors, settings and email/system messages.
4. Test fallback, reload persistence, account switching and mobile layout.

## Security architecture baseline

- Identity: provider proof -> server verification -> server-created session -> middleware -> resource authorization.
- Authorization: deny by default; least privilege; server-derived subject; per-resource ownership checks.
- Session protection: current token hashing/expiry retained while planning a controlled HttpOnly + Secure + SameSite cookie migration with CSRF defense and rollback.
- API perimeter: bounded request bodies, route-specific rate limits, strict CORS, no-store on private API responses, CSP report-only assessment.
- Secrets: provider secrets only in Cloudflare Worker secrets / CI secret store; no secrets in source, public variables, browser bundles, logs or issue reports.
- Data: account isolation, data minimization, retention/deletion, encrypted transport, private object storage, independent encrypted backups.
- Monitoring: structured security events and alerts; redact credentials, OAuth codes, session tokens, API keys, prompts and private message content.
- Research: publish only aggregate or robustly de-identified security metrics; treat pseudonymous data as personal data where it can be re-linked.
- Recovery: documented incident response, rollback and tested restore process.

## First-pass repository observations (not a complete security verdict)

1. The repository currently contains migrations `0001` through `0006`; preserve them and add new migrations only after schema review.
2. `wrangler.jsonc` declares the same D1 database under both `DB` and `neiltzy_ai_2027_db`. Confirm whether both bindings are still required; remove neither until code references are mapped.
3. `SUPABASE_PUBLISHABLE_KEY` is named as a publishable key and is not equivalent to a service-role secret. Verify that no service-role key or provider secret is placed in `vars` or frontend assets.
4. Wrangler config shows rate-limit bindings and observability enabled. Their actual route coverage, alerting, retention and production behavior still require verification.
5. A separate Draft PR #50 contains request-size and private-response cache hardening. It is not merged or deployed; review and test it independently before production rollout.

## Verification gates

### Automated
- `npm run check`
- `npm test`
- Add tests for OAuth state/nonce, session expiry/revocation, account A vs account B for every resource, role denial, API-key scopes/revocation, upload constraints, rate-limit coverage, safe logging, and migration integrity.
- Test malformed/oversized JSON, missing auth, expired/revoked sessions, duplicate requests and provider failures.
- Use synthetic fixtures only; never use real user conversations as test fixtures.

### Production smoke tests (authorized test accounts only)
- Login and logout for developer and standard test accounts.
- Open dashboard directly with valid, expired, revoked and absent sessions.
- Confirm server-provided profile identity.
- Verify mobile navigation, avatar, settings and language selector.
- Verify same account history on two devices.
- Attempt cross-account access using synthetic IDs and confirm denial without leaking existence.
- Verify no private API response is cached.
- Verify rate limiting and security events without collecting private content.

### Release gates
- No merge or production deploy while a critical/high finding is open.
- No database migration without backup/restore plan and reviewed forward/rollback strategy.
- No new storage or admin capability without ownership tests and audit coverage.
- Record evidence, commit SHA, CI run, production test date and rollback plan for each release.

## Definition of done

A component is complete only when its UI, server API, persistence, authorization, privacy behavior, observability, automated tests and production smoke tests are all verified. A visible button, placeholder panel, passing syntax check, or CI success alone is not completion.
