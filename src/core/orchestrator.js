
import { getProviderConfig } from "../config.js";
import { classifyTask } from "./task-classifier.js";

function selectProvider(providers, preferredProvider, task) {
  const taskPreference = {
    coding: ["openai", "gemini", "cloudflare"],
    research: ["openai", "gemini", "cloudflare"],
    reasoning: ["openai", "gemini", "cloudflare"],
    creative: ["gemini", "openai", "cloudflare"],
    conversation: ["gemini", "openai", "cloudflare"],
    general: ["gemini", "openai", "cloudflare"]
  };

  const category = task.category || "general";
  const defaultOrder =
    taskPreference[category] || taskPreference.general;

  const order = preferredProvider
    ? [preferredProvider, ...defaultOrder]
    : defaultOrder;

  return [...new Set(order)].find(
    (provider) => Boolean(providers[provider])
  ) || null;
}

export async function orchestrate({
  message,
  env,
  preferredProvider
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  // NEILTzy Core mengklasifikasikan tugas.
  const task = classifyTask(message);

  // Membaca konfigurasi provider yang tersedia.
  const providers = getProviderConfig(env);

  // NEILTzy Core menentukan provider yang digunakan.
  const selected = selectProvider(
    providers,
    preferredProvider,
    task
  );

  if (!selected) {
    throw new Error("Tidak ada AI provider yang tersedia.");
  }

  return {
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    task,
    provider: selected,
    message,
    decision: {
      analyzed: true,
      strategy: "task_based_provider_selection",
      finalAuthority: "NEILTzy Core"
    },
    status: "provider_selected"
  };
}
