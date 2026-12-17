import { evaluateResponse } from "../core/self-improvement.js";

import { orchestrate } from "../core/orchestrator.js";
import { executeWithFallback } from "./fallback-manager.js";

import { generateGemini } from "./gemini.js";
import { generateOpenAI } from "./openai.js";
import { generateCloudflare } from "./cloudflare.js";

const PROVIDERS = {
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

  const decision = await orchestrate({
    message,
    env,
    preferredProvider
  });

  const execution = await executeWithFallback({
    message,
    env,
    primaryProvider: decision.provider,
    providerOrder: decision.providerOrder,
    providerFunctions: PROVIDERS,
    systemPrompt
  });

  if (!execution.success) {
    const diagnostics = (execution.failures || [])
      .map(({ provider, reason }) => `${provider}: ${reason}`)
      .join("; ");
    throw new Error(diagnostics
      ? `${execution.error} Detail: ${diagnostics}`
      : execution.error || "Semua AI provider gagal.");
  }

  return {
    success: true,
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    task: decision.task,
    provider: execution.provider,
    attemptedProviders: execution.attempted,
    providerFailures: execution.failures || [],
    response: execution.response,
    qualityCheck: evaluateResponse(execution.response),
    status: "completed"
  };
}
