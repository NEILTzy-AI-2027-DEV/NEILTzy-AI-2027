import { getProviderConfig } from "../config.js";
import { classifyTask } from "./task-classifier.js";

const TASK_PROVIDER_ORDER = {
  coding: ["cloudflare"],
  research: ["cloudflare"],
  reasoning: ["cloudflare"],
  creative: ["cloudflare"],
  conversation: ["cloudflare"],
  general: ["cloudflare"]
};

export async function orchestrate({ message, env, preferredProvider }) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const task = classifyTask(message);
  const providers = getProviderConfig(env);
  const category = task.category || "general";
  const defaults = TASK_PROVIDER_ORDER[category] || TASK_PROVIDER_ORDER.general;

  // Zero-paid-API mode: ignore requests for OpenAI/Gemini and use the configured
  // Cloudflare Workers AI binding only.
  const requested = typeof preferredProvider === "string"
    ? preferredProvider.toLowerCase()
    : "";
  const providerOrder = [
    ...(requested === "cloudflare" && providers.cloudflare ? ["cloudflare"] : []),
    ...defaults
  ].filter((provider, index, list) =>
    Boolean(providers[provider]) && list.indexOf(provider) === index
  );

  const selected = providerOrder[0];
  if (!selected) {
    throw new Error("Mesin AI gratis belum tersedia. Periksa binding AI pada Cloudflare Worker.");
  }

  return {
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    task,
    provider: selected,
    providerOrder,
    message,
    decision: {
      analyzed: true,
      strategy: "cloudflare_workers_ai_zero_paid_api",
      finalAuthority: "NEILTzy Core"
    },
    status: "provider_selected"
  };
}
