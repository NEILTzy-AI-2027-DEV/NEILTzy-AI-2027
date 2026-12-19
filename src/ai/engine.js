import { orchestrate } from "../core/orchestrator.js";
import { executeWithFallback } from "./fallback-manager.js";
import { generateNeiltzyModel } from "./neiltzy-model.js";
import { generateGemini } from "./gemini.js";
import { generateOpenAI } from "./openai.js";
import { generateCloudflare } from "./cloudflare.js";

const PROVIDERS = {
  neiltzy: generateNeiltzyModel,
  gemini: generateGemini,
  openai: generateOpenAI,
  cloudflare: generateCloudflare
};

export async function runAI({
  message,
  env,
  preferredProvider,
  systemPrompt = ""
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const decision = await orchestrate({ message, env, preferredProvider });
  const execution = await executeWithFallback({
    message,
    env,
    primaryProvider: decision.provider,
    providerFunctions: PROVIDERS,
    systemPrompt
  });

  if (!execution.success) {
    throw new Error(execution.error || "Semua model AI yang tersedia gagal.");
  }

  return {
    success: true,
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    task: decision.task,
    provider: execution.provider,
    attemptedProviders: execution.attempted,
    response: execution.response,
    modelMode: execution.provider === "neiltzy" ? "self_hosted" : "external_fallback",
    decision: decision.decision,
    status: "completed"
  };
}
