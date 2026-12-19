# NEILTzy Autonomous Intelligence Directive

**Status:** Governing engineering directive  
**Applies to:** NEILTzy AI 2027, NEILTzy Core, AI Chat Engine, APIs, internal engines, memory, research, and provider integrations.  
**Primary rule:** NEILTzy Core owns the workflow, planning, routing, verification, and final synthesis. External providers are optional delegated capabilities, not the system's identity or sole source of intelligence.

## Mission

Build NEILTzy into an increasingly capable autonomous intelligence system that can understand goals, plan work, execute supported tasks internally, research when tools are available, preserve validated knowledge, evaluate outcomes, and improve through controlled engineering iterations.

Autonomy means reliable control of tools and workflows within explicit permissions. It does **not** mean unrestricted self-modification, unsupervised spending, or a claim that a foundation model has been trained.

## Six-stage development roadmap

| Stage | Capability | Required deliverables | Exit criteria |
|---|---|---|---|
| 1 | Autonomous planning foundation | Intent/task model; explicit plans; task decomposition; capability selection; execution state; safe stop/approval gates | Representative requests produce inspectable plans; malformed/empty input is rejected; plans are deterministic where expected and covered by tests |
| 2 | Internal execution: mathematics, logic, coding | Deterministic math and unit conversion; structured logic/rule evaluation; coding diagnostics; controlled code analysis/test runner where safe; typed tool contracts | Internal tasks execute without a provider; outputs pass unit, boundary, regression, and failure tests; unsupported work is escalated honestly |
| 3 | Research Engine | Query planning; web/search connector; source retrieval; date/authority checks; evidence comparison; citations; conflict/uncertainty handling | Research claims trace to sources; stale/weak/conflicting evidence is flagged; no search is claimed unless it actually ran |
| 4 | Memory & Knowledge Engine | Conversation/task memory boundaries; searchable knowledge store; source/provenance; versioning; retention/deletion controls; reusable skill registry | Only validated, permitted knowledge is promoted; retrieval is relevant and permission-aware; user data is not silently treated as model training |
| 5 | Evaluation & Adaptive Learning | Task benchmarks; scoring rubrics; regression suite; failure analysis; approved skill updates; experiment/version tracking | Improvements are measurable against a baseline; regressions can be detected and rolled back; no unverified result is promoted as knowledge |
| 6 | Gradual provider-dependency reduction | Capability inventory; internal-vs-provider routing; cost/latency/quality telemetry; fallback and provider-independent test suites | Selected task classes complete internally at an agreed quality threshold; provider use is justified by capability gaps, not hardwired as the default for every task |

Stages are cumulative, not a promise that every feature will be delivered in one release. A stage is complete only when its exit criteria are met and documented. The roadmap must remain visible and be updated as work is completed, blocked, or reprioritized.

## Operating architecture

1. **Intent & Perception:** identify user goal, constraints, mode, context, ambiguity, and risk.
2. **Planner & Decision:** decompose work into ordered steps; choose internal tools or provider delegation; track dependencies and stop conditions.
3. **Capability Registry:** advertise each real internal tool with input/output schema, permissions, availability, limits, and tests. Never advertise a placeholder as an executable capability.
4. **Execution Engine:** run deterministic internal operations first when suitable; invoke providers only for tasks that need their generative or specialized abilities.
5. **Research Engine:** use retrieval tools only when connected and available; preserve source links, timestamps, and evidence.
6. **Memory & Knowledge:** distinguish raw conversation history from validated reusable knowledge; retain provenance and access controls.
7. **Evaluation Engine:** check structure, correctness where deterministically testable, source support, policy, and task completion. Basic shape checks must never be labelled factual verification.
8. **Adaptation Engine:** propose changes from measured failures; require tests and approval before production code, prompts, routing, or knowledge policies change.

## Provider policy

- NEILTzy Core is the control plane and remains responsible for intent, plans, tool selection, orchestration, evaluation, and final response assembly.
- Gemini, OpenAI, and Workers AI may be selected as delegated execution providers according to task fit, availability, quality, latency, and cost.
- Provider output is untrusted input: validate it, handle errors/timeouts, and do not let provider text override system policy or permissions.
- Keep provider adapters replaceable. Do not hardwire business logic to a single vendor.
- Track provider attempts and failures without exposing secrets or unnecessary internal details to end users.
- Reduce provider dependence by expanding tested internal capabilities, not by pretending provider-generated output is internally generated.

## Anti-stagnation operating loop

For every development cycle:

1. Select one concrete capability or reliability gap from this directive.
2. Define a measurable acceptance test before implementation.
3. Inspect current code and dependencies; preserve working production behavior.
4. Implement in a feature branch with the smallest safe change.
5. Run syntax checks, unit tests, integration tests, and relevant failure/edge-case tests.
6. Record results, limitations, costs, and unresolved risks.
7. Merge/deploy only after required review and validation.
8. Update this directive's roadmap status and the capability registry.

At each release, publish a short engineering status: completed capabilities, evidence/tests, blockers, provider dependence, known risks, and the next measurable target. Do not mark a stage complete based on file existence, prompt wording, or a successful deployment alone.

## Autonomy and safety boundaries

**May run automatically within configured limits:** local calculations, read-only analysis, planning, approved searches, test execution in a sandbox, and retrieval of permitted knowledge.

**Requires explicit approval:** production code changes/deployments, database migrations that alter or delete user data, spending or paid API commitments, external messages/posts, account or permission changes, and irreversible actions.

**Never bypass:** authentication, authorization, privacy controls, rate limits, provider terms, or security boundaries. Never expose API keys, session tokens, private user data, or secrets to logs or model prompts unnecessarily.

## Required engineering standards

- Every capability has a documented contract, permission level, failure mode, and tests.
- Every external call has bounded timeouts, error handling, and safe fallback behavior.
- Every provider or tool result is labelled by origin internally.
- Every memory item has provenance, retention rules, and deletion behavior.
- Every learning/update operation is reviewable, versioned, testable, and reversible.
- User-visible claims must match observed execution. If a tool did not run, say so.
- Keep authentication, dashboard, and stable production routes isolated from autonomous-engine changes unless a change is explicitly required and separately tested.

## Metrics dashboard

Track at minimum:
- Internal completion rate by task category.
- Provider invocation rate and reason for delegation.
- Task success rate against a labelled test set.
- Factual/source support rate for research tasks.
- Regression rate and rollback frequency.
- Median and tail latency.
- Cost per successfully completed task.
- Tool timeout/failure rate.
- Memory retrieval relevance and knowledge promotion/rejection counts.

Do not publish a single "intelligence percentage" without a defined benchmark, dataset, and repeatable evaluation method.

## Current implementation status (initial baseline)

- Existing repository already contains task classification, orchestration/provider fallback, deterministic math support, and coding-intent diagnostics.
- The initial autonomous planning module is being introduced in the feature branch associated with this directive.
- Current task classification is keyword-based and must not be mistaken for robust semantic understanding.
- The initial response evaluator performs basic structural checks only; it does not establish factual correctness.
- Live web research, a safe code execution sandbox, validated long-term knowledge promotion, and adaptive benchmark-driven updates remain future implementation work until implemented and tested.

## Immediate next priorities

1. Validate and stabilize Stage 1, including plan correctness, task-classifier limitations, API response compatibility, and failure behavior.
2. Build Stage 2 internal execution capabilities with deterministic tests and safe boundaries.
3. Add capability registry and telemetry so internal-vs-provider decisions are measurable.
4. Implement Stage 3 research only with real search/retrieval tools and source provenance.
5. Continue Stages 4–6 through separately tested, reviewable increments.

**This directive is the governing roadmap.** If implementation choices conflict with it, prefer the directive unless a documented security, reliability, cost, or user requirement justifies a change.
