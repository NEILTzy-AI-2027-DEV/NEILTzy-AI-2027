import { orchestrate } from "./orchestrator.js";
import { createAutonomousPlan } from "./planner-engine.js";
import { buildRequestContext } from "./context-engine.js";
import { consultTeachers } from "../ai/teacher-manager.js";
import { generateNeiltzyModel } from "../ai/neiltzy-model.js";
import { generateGemini } from "../ai/gemini.js";
import { generateOpenAI } from "../ai/openai.js";
import { generateCloudflare } from "../ai/cloudflare.js";

const MODEL_EXECUTORS = {
  neiltzy: generateNeiltzyModel,
  gemini: generateGemini,
  openai: generateOpenAI,
  cloudflare: generateCloudflare
};

/**
 * Main request entry point. NEILTzy Core owns planning and provider decisions.
 * A selected provider is called once; provider failures are surfaced, not silently
 * re-labelled as a fallback. Explicit teacher consultation can query both teachers.
 */
export async function runNeiltzyCore({
  message,
  env,
  preferredProvider,
  systemPrompt = "",
  teacherConsultation = false,
  retainForLearning = false,
  learningConsent = false
}) {
  const decision = await orchestrate({ message, env, preferredProvider });
  const context = buildRequestContext({ message, task: decision.task });
  const plan = createAutonomousPlan({
    task: decision.task,
    teacherConsultation
  });

  let response;
  let teacherReport = null;
  let provider = decision.provider;
  let attemptedProviders = [];

  if (teacherConsultation) {
    teacherReport = await consultTeachers({
      message: context.message,
      env,
      systemPrompt,
      teachers: ["openai", "gemini"],
      retainForLearning,
      consent: learningConsent
    });
    const chosen = teacherReport.results.find((item) => item.provider === decision.provider && item.success)
      || teacherReport.results.find((item) => item.success);
    if (!chosen) throw new Error("Konsultasi Guru Besar AI tidak menghasilkan jawaban.");
    provider = chosen.provider;
    response = chosen.response;
    attemptedProviders = teacherReport.results.map((item) => item.provider);
  } else {
    const execute = MODEL_EXECUTORS[provider];
    if (!execute) throw new Error("Mesin eksekusi provider tidak tersedia.");
    response = await execute({ message: context.message, env, systemPrompt });
    if (!response) throw new Error("Model yang dipilih tidak menghasilkan jawaban.");
    attemptedProviders = [provider];
  }

  return {
    success: true,
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    task: decision.task,
    provider,
    attemptedProviders,
    response,
    modelMode: provider === "neiltzy" ? "self_hosted" : "external_model",
    providerRole: provider === "neiltzy" ? "internal_model" : (provider === "openai" || provider === "gemini" ? "guru_besar_ai" : "external_inference_provider"),
    decision: {
      ...decision.decision,
      strategy: teacherConsultation ? "neiltzy_core_teacher_consultation" : "neiltzy_core_direct_execution",
      finalAuthority: "NEILTzy Core"
    },
    autonomousPlan: plan,
    teacherReport,
    trainingPerformed: false,
    status: "completed"
  };
}
