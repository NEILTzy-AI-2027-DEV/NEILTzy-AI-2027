
import { getProviderConfig } from "../config.js";

export async function orchestrate({
  message,
  env,
  preferredProvider
}) {
  if (!message || typeof message !== "string") {
    throw new Error("Pesan tidak valid.");
  }

  const providers = getProviderConfig(env);

  const order = preferredProvider
    ? [preferredProvider, "gemini", "openai", "cloudflare"]
    : ["gemini", "openai", "cloudflare"];

  const selected = [...new Set(order)].find(
    (provider) => providers[provider]
  );

  if (!selected) {
    throw new Error("Tidak ada AI provider yang tersedia.");
  }

  return {
    platform: "NEILTzy AI 2027",
    authority: "NEILTzy Core",
    provider: selected,
    message,
    status: "provider_selected"
  };
}
