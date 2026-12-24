import { getProviderConfig } from "../config.js";
import { classifyTask } from "./task-classifier.js";

function selectProvider(providers, preferredProvider, task, strictProvider = false) {
  const taskPreference = {
    coding: ["neiltzy", "openai", "gemini", "cloudflare"],
    research: ["neiltzy", "openai", "gemini", "cloudflare"],
    reasoning: ["neiltzy", "openai", "gemini", "cloudflare"],
    creative: ["neiltzy", "gemini", "openai", "cloudflare"],
    conversation: ["neiltzy", "gemini", "openai", "cloudflare"],
    general: ["neiltzy", "gemini", "openai", "cloudflare"]
  };

  const category = task.category || "general";
  const defaultOrder = taskPreference[category] || taskPreference.general;
  if (strictProvider && preferredProvider) {
    return providers[preferredProvider] ? preferredProvider : null;
  }

  const order = preferredProvider
    ? [preferredProvider, ...defaultOrder]
    : defaultOrder;

  return [...new Set(order)].find((provider) => Boolean(providers[provider])) || null;
}

export async function orchestrate({ message, env, preferredProvider, strictProvider = false }) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const task = classifyTask(message);
  const providers = getProviderConfig(env);
  const selected = selectProvider(providers, preferredProvider, task, strictProvider);

  if (!selected) {
    if (strictProvider && preferredProvider) {
      const error = new Error(`Provider AI yang dipilih tidak tersedia: ${preferredProvider}. Periksa konfigurasi API key provider tersebut.`);
      error.code = "SELECTED_PROVIDER_UNAVAILABLE";
      throw error;
    }
    throw new Error("Tidak ada model AI atau Guru Besar AI yang tersedia. Konfigurasikan model internal atau provider konsultasi.");
  }

  return {
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    task,
    provider: selected,
    message,
    decision: {
      analyzed: true,
      strategy: selected === "neiltzy"
        ? "neiltzy_core_internal_model"
        : "neiltzy_core_teacher_assisted_execution",
      finalAuthority: "NEILTzy Core",
      selfHostedModelAvailable: providers.neiltzy
    },
    status: "provider_selected"
  };
}
