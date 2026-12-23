# NEILTzy Autonomous Intelligence Directive

**Status:** Governing engineering directive  
**Applies to:** NEILTzy AI 2027, NEILTzy Core, AI Chat Engine, APIs, internal engines, memory, research, and provider integrations.  
**Primary rule:** NEILTzy Core owns workflow, planning, routing, verification, and final synthesis. External providers are optional delegated capabilities, not the system's identity or sole source of intelligence.

## Mission

Build NEILTzy into an increasingly capable autonomous intelligence system that understands goals, plans work, executes supported tasks internally, researches when real tools are available, preserves validated knowledge, evaluates outcomes, and improves through controlled engineering iterations.

Autonomy means reliable control of tools and workflows within explicit permissions. It does not mean unrestricted self-modification, unsupervised spending, or a claim that a foundation model has been trained.

## Six-stage development roadmap

| Stage | Capability | Required deliverables | Exit criteria |
|---|---|---|---|
| 1 | Autonomous planning foundation | Intent/task model; explicit plans; task decomposition; capability selection; execution state; safe stop/approval gates | Representative requests produce inspectable plans; malformed input is rejected; plans are deterministic where expected and covered by tests |
| 2 | Internal execution: mathematics, logic, coding | Deterministic math and unit conversion; structured logic/rule evaluation; coding diagnostics; controlled code analysis/test runner where safe; typed tool contracts | Internal tasks execute without a provider; outputs pass unit, boundary, regression, and failure tests; unsupported work is escalated honestly |
| 3 | Research Engine | Query planning; search connector; source retrieval; date/authority checks; evidence comparison; citations; conflict/uncertainty handling | Research claims trace to sources; weak/conflicting evidence is flagged; no search is claimed unless it ran |
| 4 | Memory & Knowledge Engine | Conversation/task memory boundaries; searchable knowledge store; provenance; versioning; retention/deletion; reusable skill registry | Only validated, permitted knowledge is promoted; retrieval is relevant and permission-aware |
| 5 | Evaluation & Adaptive Learning | Benchmarks; scoring rubrics; regression suite; failure analysis; approved skill updates; experiment/version tracking | Improvements are measurable against baseline; regressions can be rolled back; no unverified result is promoted |
| 6 | Gradual provider-dependency reduction | Capability inventory; internal/provider routing; cost/latency/quality telemetry; fallback and provider-independent tests | Selected task classes complete internally at an agreed quality threshold; provider use is justified by capability gaps |

Stages are cumulative. A stage is complete only when its exit criteria are met and documented. The roadmap must remain visible and be updated as work is completed, blocked, or reprioritized.

## Operating architecture

1. **Intent & Perception:** identify goal, constraints, mode, context, ambiguity, and risk.
2. **Planner & Decision:** decompose work into ordered steps; choose internal tools or provider delegation; track dependencies and stop conditions.
3. **Capability Registry:** expose each real tool with input/output schema, permissions, availability, limits, and tests. Never advertise placeholders as executable.
4. **Execution Engine:** run deterministic internal operations first when suitable; invoke providers only for tasks that need generative or specialized abilities.
5. **Research Engine:** retrieve only through connected tools; preserve source links, timestamps, and evidence.
6. **Memory & Knowledge:** distinguish raw chat history from validated reusable knowledge; retain provenance and access controls.
7. **Evaluation Engine:** check structure, deterministic correctness, source support, policy, and task completion. Basic shape checks are not factual verification.
8. **Adaptation Engine:** propose changes from measured failures; require tests and approval before production code, prompts, routing, or knowledge policies change.

## Provider policy

- NEILTzy Core is the control plane responsible for intent, plans, tool selection, orchestration, evaluation, and final response assembly.
- Gemini, OpenAI, and Workers AI are delegated providers selected by task fit, availability, quality, latency, and cost.
- Provider output is untrusted input; validate it and never let it override system policy or permissions.
- Keep adapters replaceable and business logic vendor-neutral.
- Reduce dependence by expanding tested internal capabilities, not by relabelling provider output as internal intelligence.

## Anti-stagnation operating loop

For every development cycle:
1. Select one measurable capability or reliability gap.
2. Define acceptance tests before implementation.
3. Inspect current code and dependencies; preserve production behavior.
4. Implement in a feature branch with the smallest safe change.
5. Run syntax, unit, integration, edge-case, and failure tests.
6. Record evidence, limitations, cost, and unresolved risks.
7. Merge/deploy only after review and validation.
8. Update this directive and publish completed work, evidence, blockers, provider dependence, risks, and next target.

## Autonomy and safety boundaries

**May run automatically within configured limits:** local calculations, read-only analysis, planning, approved searches, sandboxed tests, and retrieval of permitted knowledge.

**Requires explicit approval:** production code changes/deployments, data-altering migrations, spending, external messages/posts, account/permission changes, and irreversible actions.

**Never bypass:** authentication, authorization, privacy controls, rate limits, provider terms, or security boundaries. Never expose secrets or session tokens to logs or model prompts.

## Required engineering standards

- Every capability has a contract, permission level, failure mode, and tests.
- Every external call has bounded timeouts, error handling, and safe fallback.
- Every tool/provider result is labelled by origin internally.
- Every memory item has provenance, retention rules, and deletion behavior.
- Every learning/update is reviewable, versioned, tested, and reversible.
- User-visible claims must match observed execution.
- Keep authentication, dashboard, and stable production routes isolated unless explicitly required and separately tested.

## Metrics dashboard

Track internal completion by category, provider invocation and reason, task success on labelled tests, source-support rate, regression/rollback rate, latency, cost per successful task, tool failures, and knowledge promotion/rejection counts.

Do not publish an "intelligence percentage" without a defined benchmark, dataset, and repeatable method.

## Current implementation status

### Stage 1 — foundation implemented, validation pending
- Feature branch contains a planning module that creates inspectable task plans, adds internal/provider-owned steps, and emits execution metadata from the chat API.
- Task classification remains keyword-based; this is not robust semantic intent understanding.
- The response evaluator performs basic structural checks only; it does not prove factual correctness.
- Completion remains conditional on CI, integration, and failure-case validation.

### Stage 2 — first executable slice implemented, validation pending
- Existing deterministic math parser is reused by a new internal execution engine.
- Standalone arithmetic requests can return a computed result from NEILTzy without invoking an AI provider.
- A structured conjunction-rule evaluator can test exact facts against required conditions without a provider.
- Coding intent diagnostics are available, but arbitrary code execution, full static analysis, compiler/test sandbox, and general autonomous coding are not implemented. Such requests must still be delegated or reported as unsupported.
- The new execution engine is integrated into the chat route; internal-vs-provider origin is included in autonomous execution metadata.
- New unit tests cover arithmetic, structured logic, mixed-language requests, empty input, and honest coding delegation.

## Immediate next priorities

1. Run CI and inspect failures on the current feature branch; fix any regressions before calling Stages 1 or 2 complete.
2. Expand internal execution to safe unit conversion, richer logic operators, and read-only code diagnostics with dedicated tests.
3. Add a capability registry and telemetry to measure internal completion versus provider delegation.
4. Implement Stage 3 only with real search/retrieval tools and source provenance.
5. Continue Stages 4–6 as separately tested and reviewable increments.

**This directive is the governing roadmap.** If implementation choices conflict with it, prefer this directive unless a documented security, reliability, cost, or user requirement justifies a change.


## Stage 2 expansion — implementation in progress

### Delivered in feature branch `feat/internal-execution-expansion`
- Added deterministic Boolean expression evaluation with NOT/AND/OR precedence, parentheses, missing-fact reporting, and bounded forward-chaining rules.
- Added unit conversions for length, mass, time, volume, and temperature, with incompatible-unit rejection.
- Added read-only static code diagnostics for delimiter/string/comment issues and selected high-risk code patterns.
- Integrated unit conversion and explicit Boolean expressions into the existing `/api/chat` route so supported requests can complete with `provider: "internal"`.
- Integrated fenced-code static diagnostics into AI Chat metadata and provider context. Submitted code is not executed.
- Added unit and HTTP-route integration tests that exercise internal conversion, Boolean logic, and code-analysis metadata without requiring a provider.

### Current supported chat syntax
- Unit conversion: `Konversi 5 km ke m`, `Ubah 3 kg menjadi g`.
- Boolean logic: `logika: A AND NOT B; fakta: A`. Supported operators: `NOT`, `AND`, `OR`, `!`, `&&`, `||`, and parentheses.
- Code review: include a fenced code block and ask NEILTzy to inspect it. Diagnostics are heuristic/static and do not compile or execute the code.

### Explicit blockers / safety boundary
- A production-grade untrusted-code sandbox is not yet configured. Cloudflare Worker code must not use `eval()`, `Function()`, or unrestricted process execution to simulate one.
- A real sandbox requires a separately isolated runner/service, strict CPU/memory/time/network limits, ephemeral filesystem, no production credentials, and an authenticated narrow request/response contract. Do not enable arbitrary execution until this infrastructure and threat model are reviewed.
- Full chat route integration tests and the new capability tests must pass CI before this expansion is considered validated.
- Stage 2 remains in progress; Stage 1/2 are not declared complete and production has not been changed.


## Stage 6 expansion — self-hosted model foundation in progress

### Delivered on `feat/self-hosted-model-foundation`
- Added a dedicated `neiltzy` model adapter for an HTTPS OpenAI-compatible inference endpoint operated by the NEILTzy project.
- NEILTzy Core now prefers the configured self-hosted endpoint before Gemini, OpenAI, and Workers AI.
- External providers remain fallback options if the self-hosted endpoint fails; they are not required when the self-hosted model is configured and healthy.
- Added bounded request timeout, HTTPS-only endpoint validation, bearer-secret handling, response validation, and explicit model-origin metadata.
- Added adapter and routing tests, plus an operations guide covering endpoint configuration, model ownership, data governance, evaluation, and deployment gates.

### Critical distinction
This change is an integration foundation, not a trained NEILTzy foundation model. Model weights and inference still run on a separate host. Cloudflare Worker remains the API/authentication/orchestration layer and does not host GPU model weights. A third-party inference endpoint would still be an external dependency; genuine infrastructure independence requires the project to own or control the model host and its operations.

### Required next milestones
1. Choose an open-weight model only after reviewing its license, language quality, context length, hardware footprint, and commercial-use restrictions.
2. Create a privacy-aware, provenance-tracked dataset; do not silently train on private user conversations.
3. Establish repeatable baseline benchmarks before adaptation.
4. Fine-tune/adapt only against measured gaps and preserve model/data/evaluation versions.
5. Provision a controlled inference host, secure its endpoint, and test capacity, latency, failure recovery, cost, and rollback.
6. Run shadow/canary evaluations before switching production traffic; retain provider fallback until quality and availability targets are met.

### Validation and release status
- Adapter and routing test files have been added, but this stacked PR has not yet run CI.
- No model endpoint or model weights have been provisioned by this code change.
- No Cloudflare production secrets have been configured.
- No PR has been merged and no production deployment has occurred.
- The new PR depends on the earlier Stage 1 and Stage 2 branches being merged first.


## Architecture correction — Guru Besar AI learning relationship

The intended relationship is **NEILTzy Core as the owner/learner and OpenAI + Gemini as Guru Besar AI (Learning Providers)**. This clarification supersedes any earlier wording that treats OpenAI or Gemini merely as fallback providers, and it corrects the earlier “self-hosted model first, external fallback” interpretation as the long-term architecture.

- NEILTzy Core owns intent, planning, tool selection, permissions, evaluation, memory policy, and final synthesis.
- OpenAI and Gemini are callable teachers. Core deliberately decides when to consult one or both, for what reason, and within what privacy, time, and cost limits.
- The Learning & Evaluation Engine preserves teacher outputs separately, compares them, extracts claims, identifies disagreement, and verifies claims using primary sources, deterministic calculations, tests, or qualified review.
- Agreement between teachers is not proof. Teacher outputs are untrusted candidate material until verified.
- Only permitted, provenance-backed, quality-reviewed knowledge may be promoted. Private user conversations must not be silently used for training.
- NEILTzy's internal model/runtime and deterministic engines are capabilities owned by the project; they are not synonymous with NEILTzy Core.
- The current runtime files on this branch still implement provider fallback semantics. The teacher-learning architecture is a target and must be implemented separately with tests; documentation does not mean it is already running.

See `docs/NEILTzy-Knowledge-Foundation.md` for the knowledge charter, candidate record, evaluation framework, governance rules, and staged implementation plan.
