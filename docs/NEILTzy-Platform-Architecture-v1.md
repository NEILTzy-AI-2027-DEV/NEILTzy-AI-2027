# NEILTzy Platform Architecture v1
**Status:** Architecture proposal on an isolated feature branch. Not merged, not deployed, and not a claim that every subsystem exists.
**Authority:** NEILTzy Core is the platform control plane. Providers, connectors, storage, compute, and devices are replaceable capabilities.
**Compatibility:** Extend the current application; do not rebuild or bypass existing auth, sessions, chat, guest mode, dashboard, Google OAuth, D1, or Cloudflare Worker routing.

## 1. Mission and non-goals

Build a provider-independent AI platform that can:
- converse through the existing NEILTzy experience;
- select appropriate model providers and internal tools under Core policy;
- connect to third-party websites through official APIs, OAuth, and user-granted scopes;
- retrieve and preserve permissioned knowledge with provenance;
- measure quality, reliability, latency, and cost;
- operate on Cloudflare as the control plane while allowing separately hosted inference and future device/robot systems.

This architecture does **not** promise consciousness, perfect security, universal access to every website, a hidden GPT-6 identity, or immunity from compromise. GPT-6 weights, private runtime, and internal credentials are not embedded or transferred. Security comes from verifiable controls and operational discipline.

## 2. Logical system map

```text
Web / Mobile / Future Device Clients
                 |
          Existing Worker Edge
                 |
    Existing Authentication + Sessions
                 |
          NEILTzy Core Control Plane
       /          |           \
  Policy      Planner      Capability Registry
    |            |                |
 Guardian    Workflow Engine   Permission Broker
    |            |                |
    +------------+----------------+
                 |
       Execution / Orchestration
       /          |             \
 Internal Tools  Model Gateway   Connector Gateway
       |          |             |
 Deterministic   Provider       Official APIs / OAuth
 Engines         Adapters       User-scoped access
       \          |             /
        +---------+-------------+
                  |
       Verification + Result Composer
                  |
       Memory / Knowledge / Evaluation
                  |
        Audit + Observability + Recovery

Separate execution plane (future):
  Self-hosted model inference / GPU compute / isolated workers
  Device gateway / robotics adapters / physical safety interlocks
```

The Core owns decisions. A model can propose content; it cannot grant itself permissions, approve its own actions, rewrite policy, or promote its own output into trusted memory.

## 3. Bounded subsystem contracts

### 3.1 Core Control Plane
Responsibilities:
- accept authenticated request context from trusted middleware;
- classify intent and risk;
- create an inspectable task plan with dependencies and stop conditions;
- select only registered capabilities;
- enforce budget, timeout, quota, and approval requirements;
- validate results and compose the final response.

Contract: no provider or connector receives authority merely because it was selected. All actions pass through server-side policy and capability authorization.

### 3.2 Guardian Intelligence (NGI)
Responsibilities:
- deterministic threat triage;
- developer-action authorization using server-verified identity and MFA;
- independent, short-lived approval for sensitive operations;
- recovery recommendations and incident escalation.

Required integration boundary:
- principal data must come from trusted server-side authentication, never request JSON, query parameters, or caller-controlled headers;
- approvals must come from a separate trusted approval service and bind actor, action, resource, expiry, and nonce;
- no self-approval for high-impact operations;
- deny by default and emit a durable audit event before/after protected actions as appropriate.

Current evidence: NGI foundation exists in PR #93, isolated from the runtime. It is not yet integrated and its audit event explicitly reports that persistence is unavailable.

### 3.3 Model Gateway and Model Integrity
Every model adapter must implement a common contract:
- provider ID and model ID;
- pinned model/version identifier where provider supports it;
- declared capabilities and supported modalities;
- input/output limits and timeout;
- cost and rate-limit metadata;
- data classification and allowed data classes;
- health/circuit-breaker state;
- structured error categories;
- evaluation profile and provenance metadata.

Integrity controls:
1. keep provider credentials only in server-side secret storage;
2. pin model/version/configuration where supported and record every change;
3. validate signed model artifacts and checksums for self-hosted weights;
4. record artifact origin, license, build provenance, SBOM, and deployment digest;
5. run benchmark and safety suites before routing changes;
6. use shadow/canary rollout and rollback for new models;
7. treat every model response as untrusted data.

A model's name, hidden prompt, or secret phrase is not an authentication factor. Do not create a GPT-6-only backdoor or provider privilege.

### 3.4 Universal Access / Connector Gateway
Purpose: safely operate across websites and services that explicitly support integration.

Connection lifecycle:
1. user chooses a named service;
2. redirect through its official OAuth/authorization flow;
3. validate state, PKCE where supported, issuer, audience, redirect URI, and callback;
4. request minimum scopes needed for the task;
5. store tokens encrypted server-side with tenant/user ownership;
6. refresh, rotate, revoke, and delete tokens safely;
7. expose only typed, allowlisted operations to the planner.

Each connector declares:
- service and API version;
- OAuth issuer/client configuration;
- required and optional scopes;
- allowed operations and schemas;
- data classification;
- per-user and per-service rate limits;
- timeout/retry policy;
- redirect and destination policy;
- audit and revocation behavior.

Rules:
- no password collection for third-party sites;
- no bypass of CAPTCHA, paywalls, access controls, or provider terms;
- no broad wildcard scope by default;
- no arbitrary URL fetch from user/model output;
- enforce SSRF/DNS-rebinding and redirect checks at every hop;
- re-check authorization for each operation and each resource;
- show users which service, scopes, and actions are connected.

A connector can only access what the service API and user consent permit. Some sites will not expose APIs; those remain unsupported until an authorized integration exists.

### 3.5 Memory, Knowledge, and Learning
Keep four stores logically separate:
- conversation history (user-owned, retention/deletion controls);
- retrieval knowledge (source-backed documents and embeddings);
- verified reusable skills (tested procedures with version and owner);
- training datasets (separate governance, license, consent, and evaluation).

Promotion lifecycle:
`raw input -> candidate -> privacy/license review -> source or test verification -> human/policy approval where required -> versioned knowledge`

Teacher/model agreement is not proof. Every promoted fact or procedure needs provenance, validation method, confidence/limitations, timestamp, and rollback/deletion path. Private chat and uploads are not training data by default.

### 3.6 Resource Orchestrator
Track and enforce:
- provider and model cost estimates;
- per-user, per-project, and platform budgets;
- CPU/GPU/memory/time ceilings;
- queue depth, concurrency, and cancellation;
- storage and egress limits;
- retry/circuit-breaker budgets;
- priority and fairness policies.

Start with visibility and hard quotas before automated resource allocation. Cloudflare Worker is the API/control plane; sustained GPU inference belongs on separately provisioned compute with its own isolation and monitoring.

### 3.7 Verification and Observability
Every task should produce a trace containing:
- request/task ID and authenticated tenant context (never raw secrets);
- plan and selected capability IDs;
- model/provider version and config digest;
- connector/service and granted scope identifiers;
- approval references for protected actions;
- duration, token/compute use, cost estimate, retry count;
- validation outcomes and redacted error category;
- final status and provenance references.

Logs must be redacted, access-controlled, retained according to policy, and tamper-evident. A log held only in process memory is not a durable audit system. Add persistence only after schema, retention, access, and migration review.

### 3.8 Device and Robotics Bridge
Future physical-device actions require a separate device identity and safety boundary:
- authenticated device enrollment and mutual authentication;
- explicit capability allowlist per device;
- signed commands, replay protection, expiry, and sequence IDs;
- physical emergency stop and local safety interlocks;
- geofence/speed/force/temperature limits as appropriate;
- human confirmation for hazardous or irreversible actions;
- simulation and hardware-in-the-loop tests before real-world operation.

The language model must never be the sole safety controller for a physical actuator.

## 4. Trust and permission model

Use distinct principals and least privilege:
- end user: their own data and explicitly connected services;
- developer: scoped maintenance capabilities after server-side identity and MFA checks;
- service identity: one service-to-service capability, short-lived credentials;
- model provider: inference only, no authority over platform state;
- connector: one service API and granted scopes;
- device identity: only its enrolled device capabilities.

Authorization decision inputs must be server-derived: principal, role, tenant, action, resource, policy version, MFA state, approval, and risk classification. Never trust client-supplied role, user ID, approval, or scope claims.

High-impact changes require step-up authentication and a second independent approval. Emergency break-glass access, if introduced, must be time-limited, separately logged, alerted, and reviewed; it must not be a hidden permanent backdoor.

## 5. Proposed repository boundaries

These are target boundaries, not permission to create duplicate engines. Before adding code, map existing modules and choose one canonical implementation per responsibility.

| Target responsibility | Existing areas to reconcile |
|---|---|
| Core control plane | `src/core/neiltzy-core.js`, `src/core/orchestrator.js`, `src/orchestration/*` |
| Guardian/security | `src/security/*`, governance policy, NGI in PR #93 |
| Model gateway | `src/ai/*`, `src/intelligence/model-engine.js` |
| Connector gateway | `src/core/universal-api-connector-engine.js`, `src/integrations/*`, API routes |
| Memory/knowledge | `src/core/memory.js`, `src/intelligence/*`, `src/storage/*` |
| Evaluation/learning | `src/core/evaluation-engine.js`, `src/intelligence/evaluation-engine.js`, learning engines |
| Resource/observability | `src/monitoring/*`, `src/resilience/*`, governance/quota modules |
| Device/robotics | new boundary only after a concrete device and safety case exist |

Do not rename, delete, or consolidate existing modules until imports, exports, runtime callsites, tests, and data contracts have been traced.

## 6. Known gaps requiring evidence before runtime integration

Initial source inspection on the current main branch found:
- the main Core imports `prepareSystemRequest`, while `prepareSystemRequestWithCore` is defined separately; the Universal Core bridge appears disconnected from this entry path;
- the universal connector stores audit entries in an in-memory array, not durable storage;
- provider registry and fallback behavior need one documented, tested policy;
- duplicate candidate modules exist across core/intelligence/orchestration/storage and need callsite-based reconciliation;
- migration numbering includes two `0007` files and the schema/migration workflow needs reconciliation;
- the model adapter is an endpoint client, not a self-hosted model with weights;
- the NGI proposal in PR #93 is not yet wired to trusted auth/MFA/approval services.

These are audit leads, not a complete security audit. Do not mark any subsystem production-ready based on this list.

## 7. Delivery sequence and release gates

### Phase 0 — Baseline and protection
- finish read-only dependency/runtime/security/data-flow audit;
- capture current test baseline and production behavior;
- protect main and deployment paths;
- resolve migration sequence/schema drift before database changes.

Exit: inventory and risk register reviewed; no unexplained auth/session/chat regressions.

### Phase 1 — Trusted Core + Guardian
- define typed request, principal, policy, capability, approval, and audit contracts;
- integrate NGI only through trusted server-side auth and independent approval services;
- persist audit events with redaction, retention, and access controls;
- add deny-by-default and adversarial authorization tests.

Exit: negative tests prove client-supplied privilege/approval cannot authorize actions; audit persistence verified.

### Phase 2 — Model Gateway
- normalize provider adapters and model manifests;
- explicit routing policy (no silent fallback unless user/policy explicitly enables it);
- model version/config provenance, budget limits, and evaluation gates.

Exit: provider failure, timeout, rate limit, privacy, and version-change tests pass.

### Phase 3 — Universal Access
- build connector registry and OAuth lifecycle;
- begin with one low-risk, read-only connector;
- add scope display, revocation, tenant isolation, SSRF and redirect tests.

Exit: only granted scopes work; revoke takes effect; cross-user access is denied.

### Phase 4 — Verified Knowledge and Learning
- source-backed retrieval and claim verification;
- candidate knowledge workflow with provenance and consent;
- benchmark suite and regression gates.

Exit: unverified model output cannot enter trusted knowledge; measurable improvement over baseline.

### Phase 5 — Resource and self-hosted inference
- cost/compute telemetry and quotas;
- select an appropriately licensed open-weight model only after benchmark/hardware review;
- provision separate inference infrastructure and verify security/availability.

Exit: reproducible deployment, benchmark baseline, rollback, capacity and cost evidence.

### Phase 6 — Device/robotics
- select a specific device and safe, bounded use case;
- simulation, hardware-in-the-loop, emergency stop, and human override.

Exit: safety case and independent testing before physical actuation.

## 8. Engineering rules

- Audit first; feature branches and pull requests only.
- Never edit `main` directly.
- Never merge, deploy, migrate production data, or alter account settings without explicit user approval.
- Do not reinstall dependencies without evidence it is necessary.
- Do not add secrets, API keys, OAuth tokens, recovery codes, or private credentials to source control.
- Keep existing login, Google OAuth, sessions, logout, guest mode, chat, dashboard, and memory behavior protected by regression tests.
- Every capability must be marked one of: DESIGN ONLY / IMPLEMENTED-UNTESTED / TESTED / PREVIEW VERIFIED / PRODUCTION VERIFIED.
- A successful build is not proof of security, correctness, or production readiness.

## 9. First measurable milestones

1. Produce a runtime call graph and identify the canonical Core entry path.
2. Resolve the NGI trusted-principal and independent-approval integration design.
3. Specify and test a durable audit-event schema without applying a production migration.
4. Reconcile provider routing and fallback semantics.
5. Implement one official OAuth connector end-to-end in a feature branch, starting read-only.
6. Establish model/provider quality, latency, and cost benchmarks.

**Definition of success:** NEILTzy can explain what it is doing, which capability it used, what data and permissions it touched, why an action was allowed or denied, how much it cost, and how the result was verified—and can stop safely when evidence or permission is missing.
