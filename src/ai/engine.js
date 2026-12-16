
import { orchestrate } from "../core/orchestrator.js";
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
  const decision = await orchestrate({
    message,
    env,
    preferredProvider
  });

  const providerFunction = PROVIDERS[decision.provider];

  if (!providerFunction) {
    throw new Error("AI provider tidak dikenali.");
  }

  const result = await providerFunction({
    message,
    env,
    systemPrompt
  });

  return {
    success: true,
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    provider: decision.provider,
    response: result
  };
}
