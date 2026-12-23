# PROJECT-047 — Research, Sandbox, and Production Readiness Gates

Project ID: PROJECT-047  
Project status: BLOCKED — implementation is PUBLISHED to `main`; external SearXNG and trusted sandbox provisioning and runtime acceptance evidence remain outstanding.  
Canonical integration target: `main`  
Merged feature branch: `feat/project-047-main-aligned`  
Merged PR: [GitHub PR #66](https://github.com/NEILTzy-AI-2027-DEV/NEILTzy-AI-2027/pull/66), merged 2026-12-23.  
Post-merge verification: [GitHub PR #67](https://github.com/NEILTzy-AI-2027-DEV/NEILTzy-AI-2027/pull/67), merged 2026-12-23.  
Merge commit on `main`: `723e4d292688e85f621e76215c7a25765a1756bb`.  
Superseded candidate: GitHub PR #65 (closed unmerged; targeted the production branch). See `docs/PROJECT-REGISTRY.md`.

## Purpose

Deliver authenticated research retrieval and a secure sandbox boundary, with measurable gates for external research search, trusted isolated code execution, and production verification. This document does not claim external services are provisioned or that the application has passed production acceptance.

## Implemented and merged into `main`

- `src/core/research.js`: SearXNG adapter with HTTPS-only endpoint validation, redirect rejection, timeout, bounded query/results, URL validation, and an explicitly labelled official-reference catalogue fallback.
- `src/api/research.js`: authenticated API handler for provider status and research queries.
- `src/core/sandbox-adapter.js`: execution adapter that fails closed unless both a provider binding and explicit `CODE_SANDBOX_TRUSTED=true` are present. It never evaluates arbitrary code in the Worker isolate.
- `src/api/sandbox.js`: authenticated status and execution API.
- `src/index.js`: routes both APIs through session authentication and the account rate limiter.
- Tests: `tests/project-047-research.test.js` and `tests/project-047-sandbox.test.js`.

Verification: PR #66 is merged and its merge commit is the current `main` head. All three PR workflows passed on head `e2f38808d282c80be4fdae7e0fe04ac497d182bc`. Deployment workflow run #433 completed successfully for merge commit `723e4d292688e85f621e76215c7a25765a1756bb`. PR #67 added the post-deploy `/api/health` smoke check. Deployment workflow run #434 completed successfully for `main` commit `e341f987143f30be35e608db094992a11dcf89c0`; its health smoke test passed, confirming HTTP success and the expected `success=true`, `worker=running` response.

The legacy `rebuild/neiltzy-ai-foundation` branch is not being blindly synchronized: GitHub compare showed it has diverged substantially from `main` (286 commits ahead and 214 behind at the time of audit). It requires a separate file-by-file reconciliation plan; no force push or bulk merge is authorized.

## Gate 1 — Research search provider (SearXNG)

Current state: adapter and official-reference fallback are implemented. SearXNG is not yet evidenced as provisioned or configured.

Acceptance criteria:
- [ ] Deploy a dedicated HTTPS SearXNG endpoint outside the Worker on an operator-controlled, always-on host.
- [ ] Confirm `/search?format=json&q=neiltzy-readiness-check` returns HTTP 200 and valid JSON.
- [ ] Configure Worker variable `SEARXNG_BASE_URL` with the HTTPS service root; keep credentials out of Git.
- [ ] Run 10 representative research queries through the Worker integration; at least 9/10 return valid structured results.
- [ ] Record per-query success, source count, and latency; target p95 latency is at most 5 seconds.
- [ ] Verify official-reference fallback remains functional when SearXNG is unavailable and that the API does not label a reference catalogue as live search.

Evidence required for PASS: non-secret deployment URL, sanitized endpoint check, test date, 10-query result summary, latency summary, and fallback test result.

## Gate 2 — Trusted isolated code execution

Current state: fail-closed adapter and API are implemented. No trusted provider is configured; execution must remain disabled.

Acceptance criteria:
- [ ] Select and provision a separate sandbox provider with a documented trust and security boundary.
- [ ] Review the provider contract before binding it as `CODE_SANDBOX`.
- [ ] Set `CODE_SANDBOX_TRUSTED=true` only after the provider review and security tests are complete.
- [ ] Enforce network-disabled execution, no inherited credentials, ephemeral per-job storage, and CPU, memory, wall-time, and output limits.
- [ ] Automated policy tests prove network and credential access are denied.
- [ ] Isolation tests prove one job cannot read another job's files or state.
- [ ] Resource-limit tests prove runaway jobs are terminated within configured limits.
- [ ] Verify missing or unhealthy providers return the documented unavailable/not-configured response and execute nothing.

Hard stop: never implement a Worker-isolate fallback for arbitrary submitted code. Do not enable execution until every security criterion has evidence.

Evidence required for PASS: provider contract, sanitized binding/status, policy-test report, isolation-test report, and resource-limit results.

## Gate 3 — CI, deployment, and production verification

Acceptance criteria for each release candidate:
- [x] GitHub Actions syntax checks and regression tests pass for merge commit `723e4d292688e85f621e76215c7a25765a1756bb` and deployment commit `e341f987143f30be35e608db094992a11dcf89c0` (run #434).
- [ ] Confirm required GitHub Actions secrets are configured; never expose their values.
- [x] The two configured D1 migration steps in deployment run #434 completed successfully. No PROJECT-047-specific schema change was required.
- [x] Worker deployment completed successfully in deployment run #434.
- [x] The new post-deploy smoke test passed in run #434: `GET /api/health` returned a successful response with `success=true` and `worker=running`.
- [ ] Authenticated end-to-end tests cover research fallback, SearXNG live search, and sandbox fail-closed behavior. Current automated tests cover the core adapter behavior; authenticated deployed E2E remains outstanding.
- [ ] Trusted-provider end-to-end tests cover isolation and resource limits before enabling execution.
- [ ] Store run URL, commit SHA, test summary, health-check result, and D1 verification result in release evidence.

A preview deployment or successful deploy step alone does not prove full application readiness.

## Gate reporting

Report each gate as one of:
- `NOT_READY`: implementation or prerequisite is missing.
- `BLOCKED`: waiting for an external operator, provider, or configuration.
- `PASS`: every acceptance criterion has supporting evidence.
- `FAIL`: one or more executed criteria failed.

Do not mark a gate PASS based on intention, configuration presence alone, or an unverified dashboard status. Link evidence to the exact commit and test date.

## Project lifecycle and Zero Hanging Files

- This document is the active readiness record for PROJECT-047 while its implementation/review is open.
- The project remains BLOCKED until required provider and production evidence is recorded.
- GitHub PR #65 is SUPERSEDED by PR #66; its issue timeline and commits are retained.
- If a later document replaces this one, mark this file SUPERSEDED and link the replacement.
- If the project is stopped, mark it CLOSED and record the reason.
- Do not delete historical GitHub PRs, commits, or branches.

## Out of scope

- Re-importing historical PR #1 source files without a verified gap on `main`.
- Modifying or deleting historical GitHub PR metadata, commits, or branches.
- Enabling arbitrary code execution inside the Cloudflare Worker isolate.
- Committing API keys, Cloudflare tokens, provider credentials, or private infrastructure secrets.
- Claiming SearXNG or a sandbox provider is live before deployment and acceptance tests are complete.
