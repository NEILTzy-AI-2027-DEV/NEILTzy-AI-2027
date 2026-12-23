# NEILTzy PR Registry

Repository: `NEILTzy-AI-2027-DEV/NEILTzy-AI-2027`  
Production branch: `rebuild/neiltzy-ai-foundation`  
Registry basis: GitHub pull-request state snapshot taken 2026-12-23.

## Naming rules

- `PR-001`, `PR-002`, ...: numeric registry IDs for PRs that were merged.
- `PR-A`, `PR-B`, ...: temporary evaluation IDs for PRs that were not merged; retire a label when its reusable work has been assessed and a replacement PR is opened.
- GitHub PR numbers and original titles are immutable source references. This registry does not rename or rewrite GitHub PR records.
- Application source files, tests, workflows, migrations, secrets, and deployment settings are not renamed or modified by this registry.
- A merged PR is not automatically proof of a live production test. Keep the CI/test evidence and any stated limitations attached to its record; do not claim a production/browser test unless evidence exists.
- Retired evaluation labels are removed from the active queue after a replacement is opened. The original GitHub PR number, title, commits, branch, and closed/open state remain untouched and available in GitHub history. Do not create duplicate success IDs.

## Numeric registry — merged PRs

The numeric IDs below are assigned in chronological order of the merged PR records. The GitHub PR number remains the authoritative source identifier.

| Registry ID | Source GitHub PR | Original title |
|---|---:|---|
| PR-001 | #3 | PR-003 · AUTH · Integrate Google sign-in with Supabase Auth |
| PR-002 | #4 | PR-004 · AUTH · Fix Google login transition to the main app |
| PR-003 | #5 | PR-005 · AUTH · Confirm app session before opening the main menu |
| PR-004 | #6 | PR-006 · AUTH · Keep login flow open and report actual session failures |
| PR-005 | #8 | PR-008 · AUTH · Fix Google OAuth identity verification and session finalization |
| PR-006 | #9 | PR-009 · UI · Open the main menu immediately after Google login |
| PR-007 | #11 | PR-011 · UI · Refresh dashboard visuals — high-detail design |
| PR-008 | #12 | PR-012 · UI · Refresh dashboard visuals — cinematic UI v2 |
| PR-009 | #13 | PR-013 · UI · Add curated cinematic photo assets to dashboard modules |
| PR-010 | #14 | PR-014 · UI · Refresh dashboard visuals — creator-grade design |
| PR-011 | #15 | PR-015 · AUTH · Fix dashboard landing for returning sessions |
| PR-012 | #16 | PR-016 · UI · Restore homepage photo background |
| PR-013 | #17 | PR-017 · BRAND · Unify login and dashboard visual identity |
| PR-014 | #18 | PR-018 · UI · Test local hero image on homepage |
| PR-015 | #19 | PR-019 · INFRA · Add local image library for Codespaces assets |
| PR-016 | #20 | PR-020 · BRAND · Apply official NEILTzy logo with CGI styling |
| PR-017 | #21 | PR-021 · BRAND · Use refined official NEILTzy logo on login and dashboard |
| PR-018 | #23 | PR-023 · AUTH · Use direct Google OAuth with Cloudflare Workers |
| PR-019 | #24 | PR-024 · AUTH · Keep Supabase as temporary Google sign-in fallback |
| PR-020 | #26 | PR-026 · AUTH · Require successful password checks before signup CAPTCHA |
| PR-021 | #27 | PR-027 · AUTH · Replace Turnstile with one-time NEILTzy CAPTCHA |
| PR-022 | #28 | PR-028 · SECURITY · Improve CAPTCHA feedback and audit signup Worker |
| PR-023 | #29 | PR-029 · AUTH · Fix signup email validation and CAPTCHA completion |
| PR-024 | #36 | PR-036 · CORE · Centralize chat control under NEILTzy Core |
| PR-025 | #37 | PR-037 · UI · Restore Normal, Medium, and Full chat resize controls |
| PR-026 | #39 | PR-039 · CORE · Enable automatic provider fallback in NEILTzy Core chat |
| PR-027 | #40 | PR-040 · AUTH · Restore Supabase-first Google sign-in |
| PR-028 | #41 | PR-041 · AUTH · Improve Google OAuth recovery and dashboard session routing |
| PR-029 | #42 | PR-042 · AUTH · Fix Google account switching and stale session reuse |
| PR-030 | #43 | PR-043 · AUTH · Retire legacy direct Google OAuth in favor of Supabase |
| PR-031 | #44 | PR-044 · TEST · Update regression tests for retired Google OAuth |
| PR-032 | #45 | PR-045 · AUTH · Reactivate Google OAuth through Cloudflare Worker |
| PR-033 | #46 | PR-046 · AUTH · Restore safe Google login and email sign-in fallback |
| PR-034 | #47 | PR-047 · AUTH · Add safe diagnostics for Google OAuth callback failures |
| PR-035 | #48 | PR-048 · AUTH · Fix session authentication regression and reject inactive accounts |
| PR-036 | #49 | PR-049 · AUTH · Restore email and Google sign-in handlers without changing login UI |
| PR-037 | #51 | PR-051 · DOCS · Establish whole-platform security and product foundation |
| PR-038 | #52 | PR-052 · SECURITY · Audit and harden Cloudflare Worker configuration |
| PR-039 | #56 | PR-056 · AUTH · Fix cookie-based session verification and logout compatibility |
| PR-040 | #57 | PR-057 · AUTH · Fix email login and registration session cookie issuance |
| PR-041 | #58 | PR-058 · AUTH · Make email account creation easier to find |
| PR-042 | #59 | PR-059 · BRAND · Use official Google branding on the sign-in button |
| PR-043 | #60 | PR-060 · AUTH · Fix shared OAuth sessions and NEILTzy registration entry |
| PR-044 | #61 | PR-061 · AUTH · Prefer canonical session cookie over stale client token |
| PR-045 | #62 | PR-062 · AUTH · Bind provider identities and enforce cookie-only sessions |
| PR-046 | #63 | PR-063 · AUTH · Make server logout reliable and repeatable |
| PR-047 | #64 | Restore NEILTzy Autonomous Intelligence Directive documentation |

## Alphabetic evaluation registry — not merged

These are not merged into the production branch. The letters are registry labels only; the original GitHub PR numbers and titles remain unchanged.

| Evaluation ID | Source GitHub PR | Original title | Evaluation note |
|---|---:|---|---|
| PR-B | #2 | PR-002 · BACKUP · Backup before NEILTzy restoration — 2026-12-18 | Not merged; preserve as historical backup reference. |
| PR-C | #7 | PR-007 · AUTH · Keep Google-authenticated users in session finalization | Closed without merge; description says callback parameters alone did not prove Google authentication. |
| PR-D | #10 | PR-010 · SECURITY · Add HttpOnly session cookie support | Superseded; do not reintroduce legacy `nt_session` or staged localStorage/Bearer migration. |
| PR-E | #22 | PR-022 · UI · Add 4K hero banner to dashboard overview | Not merged; verify asset and visual requirement before reconsidering. |
| PR-F | #25 | PR-025 · AUTH · Show missing Turnstile configuration during signup | Not merged; compare with the current CAPTCHA implementation before any reuse. |
| PR-G | #30 | PR-030 · AUTH · Isolate email authentication from chat submit guards | Closed as superseded; equivalent exclusions are already present on main according to its PR record. |
| PR-H | #31 | PR-031 · CORE · Build NEILTzy autonomous intelligence foundation | Closed draft; staged foundation was not merged/deployed. |
| PR-I | #32 | PR-032 · CORE · Add internal logic, unit conversion, and code diagnostics | Closed draft; depended on PR #31 and was not merged/deployed. |
| PR-J | #33 | PR-033 · CORE · Make NEILTzy Core the primary orchestration system | Closed draft; stacked work and full validation were incomplete. |
| PR-K | #34 | PR-034 · CORE · Integrate modular intelligence architecture for chat testing | Closed draft; not deployed; requires full CI and integration review. |
| PR-L | #35 | PR-035 · CORE · Connect orchestration, tools, integrations, governance, and tests | Closed draft; stacked work and full validation were incomplete. |
| PR-M | #38 | PR-038 · PRODUCT · Add AI-powered feedback and automatic replies | Not merged; requires review of D1 migration ordering, Resend configuration, and full validation. |
| PR-N | #50 | PR-050 · SECURITY · Prevent caching of private API responses | Closed as superseded; original session-clearing behavior conflicts with current session preservation. |
| PR-O | #53 | PR-053 · UI · Fix mobile and tablet dashboard navigation | Closed draft; CI passed per PR description, but browser/device validation was not performed. |
| PR-P | #54 | PR-054 · SECURITY · Validate email domains without mailbox-reputation inference | Closed without merge; CI passed per PR description, but production Worker/D1 and inbox-ownership tests were not performed. |
| PR-Q | #55 | PR-055 · AUTH · Fix logout confirmation and preserve sessions on failure | Closed draft; reported unit tests passed, but final check and browser/production validation were not confirmed. |

## Important interpretation

At this snapshot, GitHub reports 47 merged and 17 not merged. The numeric sequence is a registry mapping of merged source PRs, not a claim that all 47 have independently passed live production acceptance tests. The remaining alphabetical entries are active evaluation items. PR #1 was assessed as already ancestral to the production branch, so its temporary internal PR-A label has been retired and its duplicate audit note replaced by the measurable readiness-gates document in this change. The original GitHub PR #1 and its commits remain unchanged in GitHub history. No source PR body, commit, branch, or deployment setting is changed by this registry.
