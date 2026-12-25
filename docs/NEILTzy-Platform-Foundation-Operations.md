# NEILTzy Platform Foundation — Integration and Operations

**Status:** Executable policy primitives and tests on an isolated feature branch. Not wired into the Worker request path, not production-ready, and not a substitute for the existing auth or security middleware.

## Components delivered

| Component | File | Current scope |
|---|---|---|
| Capability Registry | `src/platform/capability-registry.js` | Typed allowlist, trusted-principal requirement, exact scopes, independent approval for high-risk actions |
| Model Integrity | `src/platform/model-integrity.js` | Model/provider/version manifest validation, HTTPS endpoint requirement, optional SHA-256 artifact digest |
| Connector Policy | `src/platform/connector-policy.js` | Service allowlist, operation allowlist, tenant-bound principal, exact OAuth scopes |
| Resource Budget | `src/platform/resource-budget.js` | Deterministic per-tenant request/unit budget primitive |
| Audit Sink | `src/platform/audit-sink.js` | Structured audit record and explicit persistence result; never claims persistence without a sink |
| Device Safety | `src/platform/device-safety.js` | Enrolled-device and interlock checks; separate approval for physical commands |
| Tests | `test/platform-foundation.test.js` | Authorization, manifest, quota, audit, and device-boundary tests |

## Trust boundary

The `principal`, `grantedScopes`, and `approval` arguments are security-sensitive inputs. Production callers must construct them from:
- the existing server-side session/auth middleware;
- OAuth grant records stored server-side and bound to the authenticated user/tenant;
- a separate approval service that verifies approver identity, MFA, action/resource binding, expiry, and one-time nonce.

Never forward client JSON, query parameters, or arbitrary headers as a trusted principal, OAuth grant, or approval. These primitives are not secure if the caller supplies forged values.

## Credential and secret setup

No live credential is included in this repository. Create provider credentials in the provider's official developer console, use the minimum required scopes, and store values as Cloudflare Worker secrets or another approved secret manager.

Example commands (run only after creating the corresponding credentials and confirming the Worker environment):
```sh
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put CONNECTOR_OAUTH_CLIENT_SECRET
```

These names are examples; the existing app may use different bindings. Verify the exact adapter configuration before adding secrets. Never paste secrets into chat, commit them, place them in `.env` tracked by Git, return them to browser JavaScript, or log them.

For OAuth connectors, register exact redirect URIs in the official provider console; use state and PKCE where supported; validate issuer, audience, redirect URI, state, and nonce; request the smallest scopes; encrypt tokens at rest; rotate/revoke; and isolate credentials per user/tenant. Do not use third-party passwords or session-cookie collection.

## Network reach

Supported integration classes should be added intentionally:
1. Official REST/GraphQL APIs and documented SDKs.
2. OAuth-authorized user accounts and enterprise service identities.
3. Public feeds and open datasets under their licenses/terms.
4. Standards-based protocols where the service operator permits access.
5. User-provided exports/files, with malware and privacy checks.

A site with no authorized integration path remains unavailable. Do not bypass login, MFA, CAPTCHA, paywalls, rate limits, robots restrictions, or other access controls. No universal credential or universal access token exists.

## Model trust and integrity

- Model adapters must use server-side secrets and explicit endpoint allowlists.
- Pin provider/model/version and configuration digest where available.
- For self-hosted model artifacts, verify origin, license, SHA-256 digest/signature, build provenance, and deployment image digest.
- Record model version, data classification, latency, cost, and evaluation result per task.
- Use shadow/canary rollout and rollback; model output remains untrusted.
- This module validates metadata; it does not download, verify, host, or train model weights.

## Resource enforcement

The included `ResourceBudget` is in-memory and process-local. It is useful for unit tests and as a policy primitive, not as a production quota. Cloudflare Workers may execute concurrently and across isolates. Production enforcement needs atomic shared state (for example Durable Objects or a reviewed D1 transaction strategy), per-tenant limits, provider spend limits, queue limits, cancellation, and alerts.

## Audit durability

The audit helper does not itself persist data. Before production, implement a durable append-only sink with:
- schema and migration review;
- redaction of secrets, tokens, and private prompts;
- access separation and retention policy;
- append-only or independently protected storage;
- integrity checkpoints and external alerting;
- verified read-back and recovery tests.

Do not call an in-memory array or a successful build a tamper-proof audit trail.

## Device / robotics boundary

The device helper is an authorization check only. It is not a certified safety controller. Any physical integration requires device enrollment, mutual authentication, signed expiring commands, replay protection, hardware emergency stop, local interlocks, simulation, hardware-in-the-loop testing, and human override. Do not connect real actuators until a device-specific safety case has been reviewed.

## Validation

Run:
```sh
npm test
npm run check
```

The added tests are part of the repository's normal Node test suite. Full-suite results must be read from CI after this PR is opened. This change does not alter the Worker routes or production D1 schema.

## Required integration sequence

1. Finish the read-only call-graph and data-flow audit.
2. Wire trusted principal construction from existing server-side auth; add spoofing/IDOR tests.
3. Design independent approval verification and durable audit storage.
4. Add one read-only official OAuth connector and test scope/revocation/tenant isolation.
5. Integrate model manifest/version telemetry into the existing provider gateway.
6. Replace process-local resource accounting with atomic shared enforcement.
7. Keep device integration deferred until hardware and safety requirements are specified.

No merge, production migration, secret creation, or deployment is authorized by this document.
