# PROJECT-047 — Research, Sandbox, and Production Readiness Gates

Project ID: PROJECT-047  
Status: proposed acceptance plan; no external service is claimed to be deployed.
Target branch: `rebuild/neiltzy-ai-foundation`
Historical source reviewed: GitHub PR #1 (closed, not merged into `main`); its implementation is already an ancestor of the target branch.

## Scope and non-duplication decision

The existing production branch already contains research retrieval with optional SearXNG support, the sandbox API/adapter with fail-closed behavior, the improvement-proposal lifecycle, CI/deployment automation, and a D1 verification ledger. This change does not copy or rewrite those implementations.

The remaining work is activation and evidence collection. SearXNG must run as a separate service. Code execution must use a trusted isolated provider; arbitrary submitted code must never run inside the Cloudflare Worker isolate.

## Gate 1 — Research search provider (SearXNG)

**Current state:** integration exists; service provisioning and Worker URL configuration are external prerequisites.

Acceptance criteria:
- [ ] A dedicated HTTPS SearXNG endpoint is deployed outside the Worker on an operator-controlled, always-on host.
- [ ] `/search?format=json&q=neiltzy-readiness-check` returns HTTP 200 and valid JSON.
- [ ] Worker secret/variable `SEARXNG_BASE_URL` points to the HTTPS service root; no credentials are committed to Git.
- [ ] Run 10 representative research queries through the Worker integration; at least 9/10 return a valid structured response.
- [ ] Record per-query success, source count, and latency; target p95 latency is at most 5 seconds.
- [ ] When SearXNG is unavailable, official-source fallback remains functional and the API does not report fabricated search results.

Evidence to attach before marking this gate passed: deployment URL (non-secret), sanitized endpoint check, test date, 10-query result summary, and fallback test result.

## Gate 2 — Trusted isolated code execution

**Current state:** API/adapter exists, but no `CODE_SANDBOX` provider binding is configured. The expected safe behavior is fail-closed.

Acceptance criteria:
- [ ] Select and provision a separate sandbox provider with a documented trust/security boundary.
- [ ] Bind the provider as `CODE_SANDBOX` only after its contract is reviewed.
- [ ] Provider enforces network-disabled execution, no inherited credentials, ephemeral per-job storage, and CPU, memory, wall-time, and output limits.
- [ ] Automated policy tests prove network access and credential access are denied.
- [ ] Isolation tests prove one job cannot read another job's files or state.
- [ ] Resource-limit tests prove runaway jobs are terminated within configured limits.
- [ ] When the provider is missing or unhealthy, the API returns the documented unavailable/not-configured response and executes nothing.

**Hard stop:** do not implement a Worker-isolate fallback and do not enable execution until every security criterion above has evidence.

Evidence to attach before marking this gate passed: provider contract, sanitized binding/status, policy-test report, isolation-test report, and resource-limit results.

## Gate 3 — Deployment and production verification

Acceptance criteria for each release candidate:
- [ ] Required GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are configured in repository settings; never expose their values in logs or PR comments.
- [ ] CI test and verification-ledger steps complete successfully.
- [ ] Remote D1 schema/migration step completes successfully and the verification ledger records a passing result.
- [ ] Worker deployment completes successfully.
- [ ] `GET /api/health` returns HTTP 200 with the expected healthy response.
- [ ] Authenticated end-to-end tests cover research fallback, improvement proposal create/review lifecycle, and sandbox fail-closed behavior.
- [ ] Store run URL, commit SHA, test summary, health-check result, and D1 verification result in the release evidence.

A successful deploy step or deployment comment alone is not acceptance evidence for the full application.

## Reporting format

For each gate, report one of:
- `NOT_READY`: prerequisite or implementation is missing.
- `BLOCKED`: waiting for an external operator/provider/configuration.
- `PASS`: every listed criterion has evidence.
- `FAIL`: one or more executed criteria failed.

Do not mark a gate `PASS` based on intention, configuration presence alone, or an unverified dashboard status. Keep evidence linked to the exact commit and test date.

## Out of scope

- Re-importing the historical PR #1 source tree; it is already present in the production branch ancestry.
- Changing or deleting any historical GitHub pull request, branch, or commit.
- Enabling untrusted code execution in the Worker.
- Committing API keys, Cloudflare tokens, provider credentials, or private infrastructure secrets.
- Claiming SearXNG or a sandbox provider is live before deployment and acceptance tests are complete.
