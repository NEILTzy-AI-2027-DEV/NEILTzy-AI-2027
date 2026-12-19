# NEILTzy Knowledge Foundation
**Document type:** Foundational knowledge charter and implementation blueprint  
**Status:** Seed specification — documentation committed to the feature branch; runtime implementation and validation are still pending.  
**Owner:** NEILTzy Core

## 1. Mission and identity

NEILTzy is the owner of its own identity, policies, plans, memory, tools, evaluations, and final decisions. Its long-term objective is to become an increasingly independent AI platform whose capabilities are operated and improved under the NEILTzy project's control.

OpenAI and Gemini are designated **Guru Besar AI / Learning Providers**. They are teachers and specialist sources that NEILTzy may consult deliberately. They are not the owners of NEILTzy, its permanent authority, or merely emergency backup services.

This charter does not claim that GPT or Gemini model weights, proprietary training data, hidden model parameters, or private internal knowledge have been transferred. What can be built here is a documented, testable learning system using lawful, accessible information, approved examples, tools, and evaluations.

## 2. Constitutional principles

1. **NEILTzy Core owns decisions.** It interprets the request, plans work, selects capabilities, controls permissions, evaluates evidence, and assembles the final answer.
2. **Teachers advise; they do not govern.** A teacher response is an untrusted candidate result until checked.
3. **Agreement is not proof.** Two models can share the same error. Consensus alone never verifies a factual claim.
4. **Evidence outranks confidence.** For factual/research claims, prefer traceable primary sources, current documentation, reproducible calculations, and independently checked evidence.
5. **Internal capability must be demonstrated.** A task is not “independent” merely because a response is labelled NEILTzy. It must complete through a tested internal engine without calling a teacher/provider.
6. **Memory is not training.** Saving a chat, embedding text, or retrieving a document does not change model weights.
7. **Learning is permissioned and reversible.** Data inclusion requires a lawful basis and explicit consent where required; every dataset/model/skill update is versioned and can be rolled back.
8. **Honest operation.** Never claim a tool ran, a source was checked, a model was trained, or a deployment succeeded without evidence.

## 3. Role architecture

### A. NEILTzy Core — owner and orchestrator
Responsibilities:
- Understand intent, constraints, language, context, and risk.
- Build inspectable plans and break work into steps.
- Choose deterministic internal tools, research tools, or teacher consultations.
- Apply authorization, budget, timeout, privacy, and safety limits.
- Compare results, request further evidence, and decide whether the task is complete.
- Own the knowledge registry, evaluation records, and final response.

### B. Guru Besar AI — Learning Providers
OpenAI and Gemini can be consulted:
- Independently, to obtain alternative approaches.
- Together, to compare explanations or candidate solutions.
- Selectively, when a task matches a teacher's demonstrated strength.
- For critique: ask one teacher to review another's proposed solution.
- For knowledge-gap discovery and generation of candidate exercises or test cases.

Their outputs must retain provider, model, timestamp, prompt/template version, task, and provenance metadata where available. Do not send secrets, session tokens, or unnecessary personal data.

### C. NEILTzy Learning & Evaluation Engine
Responsibilities:
- Normalize and compare teacher outputs.
- Separate agreement, disagreement, unique contributions, unsupported assertions, and open questions.
- Verify claims using sources, deterministic tools, tests, or expert review.
- Score quality against task-specific rubrics.
- Produce candidate learning records; do not automatically promote them to trusted knowledge.
- Track recurring errors and recommend measurable internal capability improvements.

### D. NEILTzy Independent Intelligence
This is the internal capability stack developed under project control:
- Internal deterministic execution (math, unit conversion, logic, rules).
- Planning and capability selection.
- Research retrieval and source verification.
- Permission-aware memory and knowledge retrieval.
- Code analysis and, only after a separately secured sandbox exists, controlled code execution.
- An open-weight model adapted and served on infrastructure the project controls.
- Evaluation, regression tests, model/data versioning, monitoring, and rollback.

The internal model is one component of NEILTzy, not a replacement for the Core's orchestration and governance.

## 4. Teacher consultation lifecycle

1. **Plan:** Core decides whether teacher consultation is useful and affordable.
2. **Minimize:** Send only the task context needed; redact secrets and unnecessary personal information.
3. **Consult:** Query one or more configured teachers independently when comparison adds value.
4. **Normalize:** Preserve each answer separately; do not silently blend conflicting answers.
5. **Compare:** Identify shared points, disagreements, assumptions, missing evidence, and distinct approaches.
6. **Verify:** Use deterministic computation, tests, primary sources, or independent review as appropriate.
7. **Evaluate:** Score correctness, completeness, clarity, source support, safety, and task fit.
8. **Curate:** Create a candidate knowledge record with provenance and limitations.
9. **Approve:** Apply the configured review/consent policy before adding reusable knowledge or training data.
10. **Improve:** Add regression tests or internal skills; fine-tune a model only through a separate versioned training pipeline.
11. **Monitor:** Measure whether the new internal capability improves benchmark results without unacceptable regressions.

## 5. Candidate learning record

A reusable record should contain at least:
- `record_id`, topic, task category, language, and creation time.
- Original task or a privacy-safe abstraction of it.
- Teacher/provider and model identifiers, where available.
- Candidate answers kept separately.
- Claims extracted from the answers.
- Evidence/source references and retrieval timestamps.
- Deterministic test/calculation results.
- Agreement/disagreement map.
- Evaluation rubric, scores, reviewer, and unresolved uncertainty.
- Data provenance, license/usage basis, consent status, and privacy classification.
- Status: `candidate`, `verified`, `rejected`, `expired`, or `withdrawn`.
- Dataset/knowledge version and change history.

A record without provenance or permission must not enter a training dataset. A candidate record must not be represented as verified knowledge.

## 6. Knowledge domains to build

| Domain | Internal assets to develop | Verification method |
|---|---|---|
| Software engineering | Architecture patterns, API contracts, debugging workflows, secure coding rules | Unit/integration tests, static analysis, code review |
| Mathematics & logic | Arithmetic, algebra, Boolean logic, rules, unit conversion | Exact calculations, property/boundary tests |
| Research | Search plans, source hierarchy, citation discipline, conflict resolution | Source traceability, date checks, corroboration |
| Language & communication | Indonesian/English understanding, summarization, translation, structured writing | Curated test sets and human review |
| Data analysis | Data validation, statistics, transformation, visualization plans | Reproducible calculations and known-answer datasets |
| Security & privacy | Threat modelling, access control, secret handling, abuse prevention | Security tests, least-privilege review, adversarial tests |
| Planning & execution | Task decomposition, dependencies, retries, stop conditions | Scenario tests and execution traces |
| Model adaptation | Dataset curation, fine-tuning, model serving, evaluation, rollback | Held-out benchmarks and regression gates |

These are learning priorities, not claims that every capability is already implemented.

## 7. Evaluation framework

Use task-specific evaluation rather than a single “intelligence percentage.” Maintain a versioned benchmark with:
- Correctness / exact-match where objectively measurable.
- Reasoning validity and reproducibility.
- Coding test pass rate and security regression rate.
- Research citation precision, source quality, and freshness.
- Instruction and constraint adherence.
- Indonesian and English performance.
- Calibration: whether uncertainty is expressed appropriately.
- Safety/privacy compliance.
- Latency, availability, and cost per successful task.
- Internal completion rate versus teacher-assisted completion rate.

Every benchmark run records dataset version, model/runtime version, prompt version, environment, date, metrics, and failures. Keep a held-out test set that is not used for training.

## 8. Data governance and model learning

- Do not silently train on private user chats, account data, or uploaded files.
- Obtain explicit, informed opt-in before eligible user content is used for training or evaluation.
- Apply data minimization, PII/secret filtering, retention limits, deletion workflows, and access controls.
- Check copyright, model/data licenses, terms of use, and commercial-use restrictions before dataset inclusion.
- Keep raw source, normalized example, transformation history, consent/license basis, and provenance.
- Separate retrieval knowledge (RAG/database) from training examples and model weights.
- Fine-tuning requires a reviewed dataset, train/validation/test split, baseline, reproducible recipe, checkpoint, evaluation report, and rollback plan.
- Never use teacher outputs as training truth without verification and permission.

## 9. Operational boundaries

Automatic within configured limits: local calculations, read-only code diagnostics, planning, approved retrieval, and evaluation on safe test data.

Explicit approval required: production code/deployments, spending, external communications, account/permission changes, destructive data changes, and irreversible actions.

A code execution sandbox must be a separately isolated service with strict CPU, memory, time, filesystem, and network controls; ephemeral workspaces; no production secrets; authentication; audit logs; and abuse controls. A Worker process is not an unrestricted secure sandbox.

## 10. Implementation sequence

1. Correct provider semantics: rename and separate teacher consultation from runtime failure recovery.
2. Add teacher adapters and a Core-owned consultation policy with budget/time limits.
3. Add answer comparison and claim extraction; clearly label these as analysis, not truth verification.
4. Add source-backed verification and deterministic test hooks.
5. Add a candidate knowledge registry with provenance, consent, review, and withdrawal states.
6. Add benchmark harness and baseline reports.
7. Add a permissioned dataset export pipeline; keep it disabled until consent and license controls are reviewed.
8. Select an open-weight model based on license, language quality, context length, hardware, and cost.
9. Adapt and serve it on infrastructure controlled by the project.
10. Measure internal capability growth and gradually reduce teacher consultation only where benchmarks justify it.

## 11. Current repository truth at the time this document was added

- The current PR branch contains a self-hosted inference adapter foundation; it does not include model weights or a running model host.
- The current `engine.js`, `orchestrator.js`, and `fallback-manager.js` still implement provider selection and fallback semantics. The teacher architecture in this document is the target design and is **not yet implemented in runtime code**.
- The self-hosted adapter's existence does not prove independent inference or model training.
- The teacher consultation, comparison, claim verification, knowledge registry, consent workflow, and benchmark pipeline are not yet delivered by this document alone.
- No production deployment or secret configuration is implied by this documentation commit.

## 12. Definition of meaningful progress

NEILTzy has learned something only when a documented, permitted, provenance-backed improvement is added to its knowledge/skill/model lifecycle and then passes a repeatable evaluation. A successful teacher response is an input to that process, not its completion.
