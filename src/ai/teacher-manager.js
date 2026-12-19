import { generateOpenAI } from "./openai.js";
import { generateGemini } from "./gemini.js";
import { evaluateTeacherSet } from "../core/evaluation-engine.js";
import { createLearningCandidate } from "../core/learning-engine.js";

const TEACHERS = Object.freeze({
  openai: generateOpenAI,
  gemini: generateGemini
});

export async function consultTeachers({
  message,
  env,
  systemPrompt = "",
  teachers = ["openai", "gemini"],
  retainForLearning = false,
  consent = false
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pertanyaan konsultasi Guru Besar AI tidak valid.");
  }

  const requested = [...new Set(teachers)].filter((name) => TEACHERS[name]);
  if (!requested.length) throw new Error("Tidak ada Guru Besar AI yang dipilih.");

  const availability = {
    openai: Boolean(env.OPENAI_API_KEY),
    gemini: Boolean(env.GEMINI_API_KEY)
  };
  const selected = requested.filter((name) => availability[name]);
  if (!selected.length) {
    throw new Error("Guru Besar AI yang dipilih belum dikonfigurasi.");
  }

  const results = await Promise.all(selected.map(async (provider) => {
    try {
      const response = await TEACHERS[provider]({ message, env, systemPrompt });
      return { provider, success: Boolean(response), response: response || null, error: null };
    } catch (error) {
      return { provider, success: false, response: null, error: error?.message || "Konsultasi gagal." };
    }
  }));

  const successful = results.filter((item) => item.success);
  const evaluation = evaluateTeacherSet(successful.map(({ provider, response }) => ({ provider, response })));
  const learningCandidates = retainForLearning
    ? successful.map(({ provider, response }) => createLearningCandidate({
        provider, prompt: message, response, consent
      }))
    : [];

  return {
    owner: "NEILTzy Core",
    role: "guru_besar_consultation",
    results,
    evaluation,
    learningCandidates,
    trainingPerformed: false,
    status: successful.length ? "consulted" : "all_consultations_failed"
  };
}
