import { getProviderConfig } from "../config.js";
import { classifyTask } from "./task-classifier.js";

const TASK_PROVIDER_ORDER = {
  coding: ["openai", "gemini", "cloudflare"],
  research: ["openai", "gemini", "cloudflare"],
  reasoning: ["openai", "gemini", "cloudflare"],
  creative: ["openai", "gemini", "cloudflare"],
  conversation: ["openai", "gemini", "cloudflare"],
  general: ["openai", "gemini", "cloudflare"]
};

export async function orchestrate({ message, env, preferredProvider }) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const task = classifyTask(message);
  const providers = getProviderConfig(env);
  const category = task.category || "general";
  const defaults = TASK_PROVIDER_ORDER[category] || TASK_PROVIDER_ORDER.general;

  // OpenAI menjadi prioritas utama; pilihan pengguna didahulukan hanya jika tersedia.
  const requested = typeof preferredProvider === "string"
    ? preferredProvider.toLowerCase()
    : "";
  const providerOrder = [
    ...(requested && providers[requested] ? [requested] : []),
    ...defaults
  ].filter((provider, index, list) =>
    Boolean(providers[provider]) && list.indexOf(provider) === index
  );

  const selected = providerOrder[0];
  if (!selected) {
    throw new Error("Tidak ada AI provider yang tersedia. Periksa konfigurasi OPENAI_API_KEY, GEMINI_API_KEY, atau binding AI.");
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
      strategy: "openai_first_with_configured_fallback",
      finalAuthority: "NEILTzy Core"
    },
    status: "provider_selected"
  };
}
