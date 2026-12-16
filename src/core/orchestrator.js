
import { getProviderConfig } from "../config.js";

function analyzeTask(message) {
  const text = message.toLowerCase();

  const categories = [
    {
      name: "coding",
      keywords: ["kode", "coding", "program", "javascript", "python", "debug", "error"]
    },
    {
      name: "reasoning",
      keywords: ["analisis", "mengapa", "alasan", "bandingkan", "evaluasi", "strategi"]
    },
    {
      name: "creative",
      keywords: ["buatkan", "desain", "ide", "cerita", "kreatif", "konten"]
    },
    {
      name: "general",
      keywords: []
    }
  ];

  const category = categories.find((item) =>
    item.keywords.some((keyword) => text.includes(keyword))
  );

  return {
    category: category?.name || "general",
    complexity:
      message.length > 1500 ? "high" :
      message.length > 500 ? "medium" : "normal"
  };
}

function selectProvider(providers, preferredProvider, task) {
  const taskPreference = {
    coding: ["openai", "gemini", "cloudflare"],
    reasoning: ["openai", "gemini", "cloudflare"],
    creative: ["gemini", "openai", "cloudflare"],
    general: ["gemini", "openai", "cloudflare"]
  };

  const order = preferredProvider
    ? [preferredProvider, ...(taskPreference[task.category] || [])]
    : taskPreference[task.category];

  return [...new Set(order)].find(
    (provider) => providers[provider]
  );
}

export async function orchestrate({
  message,
  env,
  preferredProvider
}) {
  if (!message || typeof message !== "string") {
    throw new Error("Pesan tidak valid.");
  }

  const task = analyzeTask(message);
  const providers = getProviderConfig(env);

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
      strategy: "provider_delegation",
      finalAuthority: "NEILTzy Core"
    },
    status: "provider_selected"
  };
}
