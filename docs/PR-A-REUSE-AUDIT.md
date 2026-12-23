# PR-A Reuse and Readiness Audit

Audit date: 2026-12-23
Target branch: `rebuild/neiltzy-ai-foundation`
Source: historical PR #1 (internal registry label: PR-A)
PR head audited: `0771a674f9de7397326856a7eaf3f0f7c7c39633`
Audited production head: `66d1e261cbb2ffa2738bc68088dc251ef3cd1596`

## Decision

No source files from PR-A should be copied or cherry-picked into the production branch. The production branch is a descendant of the PR-A head; comparing the production branch to the PR-A head reports zero commits ahead and two commits behind, with no file differences. The two later commits are documentation-only updates. Re-importing the 62 PR-A files would duplicate existing implementation and risk conflicts.

PR #1 itself remains closed and unmerged into `main`. Its code is present on the dedicated production branch; this is distinct from saying PR #1 was merged into `main`.

## Existing capabilities found in production

- CI/deployment workflow and verification ledger.
- Research retrieval with official-source fallback and optional SearXNG integration.
- Task planning, tool registry, operations/audit logging.
- Supervised improvement proposal lifecycle and related D1 tables.
- Sandbox API and adapter with fail-closed behavior when no isolated provider is configured.
- Additional AI/provider and multimodal API modules from the PR-A code line.

## Remaining activation and validation work

### 1. Public web search (SearXNG)
- Configure Worker variable `SEARXNG_BASE_URL` with the HTTPS root URL of a SearXNG instance that supports JSON output.
- Deploy the SearXNG stack separately on an always-on VPS/server with a domain, Docker Compose, Caddy, Valkey, and a strong secret.
- Verify `/search?format=json&q=test` works from the Worker environment.
- This service is not provisioned by the repository or Cloudflare Worker deployment.

### 2. Isolated code execution (sandbox)
- No `CODE_SANDBOX` binding is present in `wrangler.jsonc`.
- Provision a separate trusted execution provider and bind it as `CODE_SANDBOX`.
- The provider must enforce network-off execution, ephemeral job storage, and the adapter's CPU, memory, time, and output limits.
- Until configured, the sandbox correctly returns a not-configured response and does not execute submitted code. Do not enable arbitrary execution inside the Worker isolate.

### 3. CI and production verification
- Confirm GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are configured for the deployment workflow.
- Verify the latest workflow run, D1 migration/verification ledger result, and deployed `/api/health` endpoint.
- Run authenticated end-to-end checks for research, improvement proposal lifecycle, and sandbox fail-closed behavior.
- A Cloudflare deployment-success comment alone does not prove every feature is operational.

## Changes made by this audit

Documentation only. No application source, schema, secrets, Cloudflare bindings, deployment settings, historical PR metadata, or PR branches were changed. No PR was reopened, merged, or deleted.
