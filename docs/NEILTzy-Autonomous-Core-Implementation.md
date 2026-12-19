# NEILTzy Autonomous Intelligence Core — Implementation Status

## Main-system contract

The main entry point for model-assisted chat is `src/core/neiltzy-core.js`, called by `src/ai/engine.js` and then by the existing chat API.

NEILTzy Core owns:
- request validation and task selection through the orchestrator;
- request context and an explicit task plan;
- selection of one execution provider;
- optional, explicit consultation with both configured Guru Besar AI providers;
- evaluation metadata and the decision to expose results to the user.

OpenAI and Gemini are consultation/learning teachers. They are not silently substituted for one another after a provider failure. A selected execution provider is called once; a failure is surfaced to the caller. When `teacherConsultation: true` is explicitly supplied to `POST /api/chat`, the teacher manager queries both configured teachers and returns separate results plus structural evaluation.

## Implemented in this change

- Core identity and operating principles: `src/core/identity-engine.js`.
- Request context: `src/core/context-engine.js`.
- Task-specific planning: `src/core/planner-engine.js`.
- Main runtime entry point: `src/core/neiltzy-core.js`.
- Guru Besar AI consultation: `src/ai/teacher-manager.js`.
- Structural teacher-output evaluation: `src/core/evaluation-engine.js`.
- Consent-aware learning-candidate creation: `src/core/learning-engine.js`.
- Chat API opt-in for teacher consultation: `body.teacherConsultation === true`.
- Unit tests for identity, context, planning, evaluation boundaries, and learning consent.

## Important limitations

This is a first executable orchestration foundation, not a finished autonomous foundation model.

- The task classifier is still heuristic and keyword-based.
- The internal model adapter requires a separately hosted compatible inference endpoint and configured credentials. This repository does not contain model weights or a model server.
- The current math, logic, and static code-analysis engines remain bounded capabilities; static code analysis does not execute arbitrary code.
- Teacher consultation returns separate provider outputs. It does not prove facts, merge answers into a guaranteed-correct answer, or automatically train a model.
- Evaluation currently checks response structure only. Factual verification, source verification, benchmark scoring, human review, and robust quality labels are future work.
- Learning candidates are in-memory objects only. No durable knowledge registry or training dataset is written by this module.
- The chat API does not enable retention for learning by default. Private user messages must not be retained or used for training without explicit, informed consent and appropriate privacy/licensing review.
- No model fine-tuning, model-weight adaptation, GPU hosting, or production deployment is performed by this change.

## Request contract

Normal chat continues through NEILTzy Core and selects one configured execution provider. An explicit request can add Guru Besar AI comparison:

```json
{
  "message": "Analyze this architecture and compare the approaches.",
  "teacherConsultation": true
}
```

The response includes `teacherReport.results`, `teacherReport.evaluation`, and `trainingPerformed: false`. Do not interpret a teacher report as a training event or verified knowledge.

## Next engineering gates

1. Run syntax checks and the full Node test suite on the complete stacked branch.
2. Add a reliable semantic task router and explicit provider capability registry.
3. Implement source-grounded research and claim-level verification.
4. Add durable, access-controlled knowledge records with provenance and consent audit.
5. Add benchmark suites and regression gates before any model adaptation.
6. Provision and validate an independently controlled model inference host.
7. Add a real isolated code execution sandbox before enabling arbitrary code execution.
8. Verify end-to-end behavior through the deployed chat UI and production authentication.

No production deployment or merge is implied by this implementation.
