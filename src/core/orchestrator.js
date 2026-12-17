import { getProviderConfig } from "../config.js";
import { classifyTask } from "./task-classifier.js";

const TASK_PROVIDER_ORDER = {
  coding: ["openai", "gemini", "cloudflare"],
  research: ["openai", "gemini", "cloudflare"],
  reasoning: ["openai", "gemini", "cloudflare"],
  creative: ["gemini", "openai", "cloudflare"],
  conversation: ["gemini", "openai", "cloudflare"],
  general: ["gemini", "openai", "cloudflare"]
};

export async function orchestrate({ message, env, preferredProvider }) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const task = classifyTask(message);
  const providers = getProviderConfig(env);
  const category = task.category || "general";
  const defaults = TASK_PROVIDER_ORDER[category] || TASK_PROVIDER_ORDER.general;

  // Provider pilihan pengguna menjadi prioritas hanya jika benar-benar tersedia.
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
    throw new Error("Tidak ada AI provider yang tersedia. Periksa konfigurasi GEMINI_API_KEY, OPENAI_API_KEY, atau binding AI.");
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
      strategy: "task_based_provider_selection",
      finalAuthority: "NEILTzy Core"
    },
    status: "provider_selected"
  };
}
