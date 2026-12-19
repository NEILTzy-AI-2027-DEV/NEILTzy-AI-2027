import { runNeiltzyCore } from "../core/neiltzy-core.js";

export async function runAI({
  message,
  env,
  preferredProvider,
  systemPrompt = "",
  teacherConsultation = false,
  retainForLearning = false,
  learningConsent = false,
  mode = "chat"
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  return runNeiltzyCore({
    message,
    env,
    preferredProvider,
    systemPrompt,
    teacherConsultation,
    retainForLearning,
    learningConsent,
    mode
  });
}
