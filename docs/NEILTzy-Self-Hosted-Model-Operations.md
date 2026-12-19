# NEILTzy Model and Teacher Operations

**Status:** Architecture correction and operating plan. The current code on this branch is still a provider-routing/fallback implementation; the teacher workflow described below is the target and must be implemented and tested before being called active.

## 1. NEILTzy identity

NEILTzy Core owns intent understanding, planning, permissions, capability selection, evaluation, memory policy, and final response assembly.

OpenAI and Gemini are **Guru Besar AI / Learning Providers**. They are deliberate teachers that NEILTzy can consult for explanations, alternative solutions, critique, knowledge-gap discovery, and candidate examples. They are not NEILTzy's identity, final authority, or merely backup services.

The internal NEILTzy model/runtime is an independently operated capability within the larger NEILTzy system. It does not become the Core simply because it is configured.

## 2. Current implementation truth

- `src/ai/neiltzy-model.js` is an adapter to an HTTPS endpoint using an OpenAI-compatible Chat Completions shape.
- The adapter does not include model weights, training code, or an inference server.
- The current `src/ai/engine.js`, `src/core/orchestrator.js`, and `src/ai/fallback-manager.js` still select a primary provider and try other providers after failure. That is fallback semantics, not the intended teacher-learning architecture.
- The teacher consultation, comparison, source verification, consent-aware knowledge registry, and benchmark lifecycle are not yet implemented by this document.
- No model endpoint, model weights, GPU host, training dataset, or production secret is provisioned by this code change.
- This branch is stacked on earlier feature branches. No merge or production deployment is implied.

## 3. Target architecture

### NEILTzy Core
Owns the task plan and decides whether to:
- answer using a tested internal capability;
- consult Gemini, OpenAI, or both as teachers;
- use research sources or deterministic tools to verify claims;
- produce a response without retaining anything;
- create a candidate learning record subject to privacy and consent controls.

### Learning Providers (teachers)
Each provider is an independently callable adapter. A consultation is an explicit Core decision with reason, task scope, timeout, cost budget, and privacy minimization. Teacher output is untrusted candidate material.

### Learning & Evaluation Engine
- Preserve teacher outputs independently with provenance.
- Compare agreement, disagreement, assumptions, omissions, and unique ideas.
- Extract claims and identify what evidence would verify them.
- Verify with primary sources, deterministic calculations, tests, or qualified review.
- Score the result against a task-specific rubric.
- Produce candidate learning records only; never silently promote raw answers.

### Independent NEILTzy runtime
The project's internal engines and, eventually, a model served on infrastructure the project controls. Its capability is measured through benchmarks and provider-independent tests.

## 4. Runtime endpoint configuration (only when an actual host exists)

The adapter expects an HTTPS endpoint implementing the OpenAI-compatible Chat Completions request/response shape.

- `NEILTZY_MODEL_ENDPOINT`: inference endpoint URL.
- `NEILTZY_MODEL_API_KEY`: bearer credential stored as a Worker secret.
- `NEILTZY_MODEL_NAME`: model identifier accepted by the host.
- `NEILTZY_MODEL_TIMEOUT_MS`: optional bounded timeout (1,000–60,000 ms; default 20,000 ms).

Never commit real credentials or place them in logs/prompts. A third-party endpoint remains a third-party dependency even if NEILTzy owns the adapter.

## 5. Learning data governance

- No automatic training on private user chats, account records, or uploads.
- Explicit informed consent and a documented lawful basis are required for eligible user data.
- Keep provenance, provider/model identifiers, timestamps, source/license details, privacy classification, and consent status.
- Separate conversation history, retrieval knowledge, verified reusable skills, and training datasets.
- Apply PII/secret filtering, retention and deletion procedures, access controls, deduplication, and license review.
- Teacher agreement alone is not factual verification.
- Fine-tuning requires versioned data splits, baseline metrics, reproducible training configuration, checkpoint retention, held-out evaluation, and rollback.

## 6. Model ownership path

1. Select an open-weight model after license, language, context, hardware, and cost review.
2. Establish an evaluation baseline before adaptation.
3. Curate a lawful, consent-aware dataset with provenance and quality labels.
4. Adapt only where benchmarks show a measurable gap.
5. Operate inference on infrastructure controlled by the NEILTzy project.
6. Secure the endpoint with authentication, request limits, monitoring, isolation, and rollback.
7. Run shadow/canary evaluations before production routing changes.

Cloudflare Workers can remain the public API, authentication, D1, and orchestration layer. Model weights require separate CPU/GPU inference infrastructure.

## 7. Release gates

Do not describe the teacher-learning architecture as active until:
- teacher adapters can be called independently under Core policy;
- teacher consultations have time/cost/privacy controls;
- comparison and claim extraction tests pass;
- factual verification is source/test-backed rather than consensus-only;
- candidate knowledge records retain provenance and consent status;
- no unverified output is promoted;
- integration and failure tests pass.

Do not describe NEILTzy as self-hosted or independently inferencing until an actual model host and weights are provisioned and verified. Do not describe it as trained until a reproducible training/adaptation run and evaluation report exist.
