# PROJECT-047 — Research, Sandbox, and Production Readiness Gates

Project ID: PROJECT-047  
Project status: BLOCKED — readiness criteria are documented; runtime acceptance evidence is not complete.  
Canonical integration target: `main`  
Feature branch: `feat/project-047-main-aligned`  
Previous candidate: GitHub PR #65 (targets the production branch; not accepted into `main`).

## Purpose

Establish measurable, evidence-based readiness gates for research search, trusted isolated code execution, and production verification. This document does not claim that external services are provisioned or that the application has passed production acceptance.

## Existing implementation and non-duplication decision

The previous production-branch audit found existing research retrieval with optional SearXNG integration, a sandbox API/adapter that fails closed without a trusted provider, an improvement-proposal lifecycle, deployment automation, and a D1 verification ledger.

Do not copy the historical PR #1 application source into `main` as part of this documentation task. The previous audit found that implementation already present in the production branch ancestry; that does not mean PR #1 was merged into `main`. Verify current code against `main` before any implementation is proposed.

## Gate 1 — Research search provider (SearXNG)

Current state: integration exists on the production code line; external service provisioning and Worker configuration are not evidenced here.

Acceptance criteria:
- [ ] Deploy a dedicated HTTPS SearXNG endpoint outside the Worker on an operator-controlled, always-on host.
- [ ] Confirm `/search?format=json&q=neiltzy-readiness-check` returns HTTP 200 and valid JSON.
- [ ] Configure Worker variable `SEARXNG_BASE_URL` with the HTTPS service root; keep credentials out of Git.
- [ ] Run 10 representative research queries through the Worker integration; at least 9/10 return valid structured results.
- [ ] Record per-query success, source count, and latency; target p95 latency is at most 5 seconds.
- [ ] Verify official-source fallback remains functional when SearXNG is unavailable and that no fabricated results are returned.

Evidence required for PASS: non-secret deployment URL, sanitized endpoint check, test date, 10-query result summary, and fallback test result.

## Gate 2 — Trusted isolated code execution

Current state: the existing adapter is expected to fail closed when no trusted `CODE_SANDBOX` provider is configured. Provider availability and security evidence are not established by this document.

Acceptance criteria:
- [ ] Select and provision a separate sandbox provider with a documented trust and security boundary.
- [ ] Review the provider contract before binding it as `CODE_SANDBOX`.
- [ ] Enforce network-disabled execution, no inherited credentials, ephemeral per-job storage, and CPU, memory, wall-time, and output limits.
- [ ] Automated policy tests prove network and credential access are denied.
- [ ] Isolation tests prove one job cannot read another job's files or state.
- [ ] Resource-limit tests prove runaway jobs are terminated within configured limits.
- [ ] Verify missing or unhealthy providers return the documented unavailable/not-configured response and execute nothing.

Hard stop: never implement a Worker-isolate fallback for arbitrary submitted code. Do not enable execution until every security criterion has evidence.

Evidence required for PASS: provider contract, sanitized binding/status, policy-test report, isolation-test report, and resource-limit results.

## Gate 3 — CI, deployment, and production verification

Acceptance criteria for each release candidate:
- [ ] Confirm required GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are configured; never expose their values.
- [ ] CI tests and verification-ledger steps complete successfully for the exact candidate commit.
- [ ] Remote D1 schema/migration step completes and the verification ledger records PASS.
- [ ] Worker deployment completes successfully.
- [ ] `GET /api/health` returns HTTP 200 with the expected healthy response.
- [ ] Authenticated end-to-end tests cover research fallback, improvement-proposal create/review lifecycle, and sandbox fail-closed behavior.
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

- This document is the active readiness record for PROJECT-047 while its review is open.
- The project remains BLOCKED until its required evidence is recorded.
- If a later document replaces this one, mark this file SUPERSEDED and link the replacement.
- If the project is stopped, mark it CLOSED and record the reason.
- Do not delete historical GitHub PRs, commits, or branches.

## Out of scope

- Re-importing historical PR #1 source files without a verified gap on `main`.
- Modifying or deleting historical GitHub PR metadata, commits, or branches.
- Enabling arbitrary code execution inside the Cloudflare Worker isolate.
- Committing API keys, Cloudflare tokens, provider credentials, or private infrastructure secrets.
- Claiming SearXNG or a sandbox provider is live before deployment and acceptance tests are complete.
