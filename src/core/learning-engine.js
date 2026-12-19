import { evaluateTeacherResponse } from "./evaluation-engine.js";

export function createLearningCandidate({ provider, model = null, prompt, response, consent = false, source = "teacher_consultation" }) {
  const evaluation = evaluateTeacherResponse({ provider, response });
  return {
    id: null,
    type: "learning_candidate",
    source,
    provider,
    model,
    promptFingerprintOnly: true,
    prompt: consent ? prompt : null,
    response: consent ? response : null,
    contentRetained: Boolean(consent),
    consent,
    provenance: { provider, model, source },
    evaluation,
    status: consent && evaluation.verdict === "candidate_for_review" ? "pending_human_or_verified_review" : "not_eligible",
    trainingEligible: false,
    createdAt: new Date().toISOString()
  };
}
