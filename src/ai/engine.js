import { runNeiltzyCore } from "../core/neiltzy-core.js";

export async function runAI({
  message,
  env,
  preferredProvider,
  strictProvider = false,
  systemPrompt = "",
  teacherConsultation = false,
  retainForLearning = false,
  learningConsent = false,
  coreContext = {},
  mode = "chat"
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  return runNeiltzyCore({
    message,
    env,
    preferredProvider,
    strictProvider,
    systemPrompt,
    teacherConsultation,
    retainForLearning,
    learningConsent,
    coreContext,
    mode
  });
}
