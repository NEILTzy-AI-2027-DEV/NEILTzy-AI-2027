# Project Registry

This registry tracks project-level delivery state. GitHub pull-request numbers are platform-assigned and are not project sequence numbers.

| Project | Scope | Status | Active record | Replaced / related records | Next action |
|---|---|---|---|---|---|
| PROJECT-047 | Research retrieval, trusted sandbox boundary, and production readiness gates | BLOCKED — implementation PUBLISHED to `main`; deployment and health smoke test PASS; provider readiness BLOCKED | [Readiness record](PROJECT-047-READINESS-GATES-RESEARCH-SANDBOX-PRODUCTION.md); [PR #66 implementation](https://github.com/NEILTzy-AI-2027-DEV/NEILTzy-AI-2027/pull/66); [PR #67 deployment smoke test](https://github.com/NEILTzy-AI-2027-DEV/NEILTzy-AI-2027/pull/67); [run #434](https://github.com/NEILTzy-AI-2027-DEV/NEILTzy-AI-2027/actions/runs/51253626757) | PR #65 is SUPERSEDED by PR #66; PR #66 and PR #67 are merged | Provision and verify SearXNG; provision and security-test a trusted isolated sandbox; complete authenticated deployed E2E tests; reconcile the legacy production branch without bulk-merging divergent history |

## Status definitions

- `PUBLISHED`: merged into canonical `main` and verified there. Production deployment is tracked separately.
- `SUPERSEDED`: replaced by a named project, file, or PR; the replacement must be linked.
- `CLOSED`: intentionally stopped; the reason must be recorded.
- `BLOCKED`: cannot proceed yet; the next action and dependency must be recorded.

## Registry rules

1. `main` is the canonical project history and integration target.
2. A project is not PUBLISHED merely because a PR exists, a preview builds, or a deployment step succeeds.
3. Keep GitHub PR, commit, and branch history; use registry entries to explain supersession rather than deleting history.
4. Update this registry in the same reviewed change that changes a project's lifecycle status.
5. Do not invent historical mappings. Add older project records only after their identifiers, outcomes, and references are verified.
