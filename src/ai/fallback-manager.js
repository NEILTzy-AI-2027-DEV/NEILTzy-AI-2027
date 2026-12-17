import { getProviderConfig } from "../config.js";

export async function executeWithFallback({
  message,
  env,
  primaryProvider,
  providerOrder = [],
  providerFunctions,
  systemPrompt = ""
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Pesan tidak valid.");
  }

  const available = getProviderConfig(env);
  const order = [...new Set([primaryProvider, ...providerOrder])]
    .filter((provider) => Boolean(provider && available[provider] && providerFunctions[provider]));

  const attempted = [];
  const failures = [];

  for (const provider of order) {
    attempted.push(provider);
    try {
      const response = await providerFunctions[provider]({
        message,
        env,
        systemPrompt
      });

      if (typeof response !== "string" || !response.trim()) {
        throw new Error("Respons kosong atau tidak valid.");
      }

      return {
        success: true,
        provider,
        response: response.trim(),
        attempted,
        failures
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Kesalahan provider tidak diketahui.";
      failures.push({ provider, reason });
      console.error(`Provider ${provider} gagal: ${reason}`);
    }
  }

  return {
    success: false,
    provider: null,
    response: null,
    attempted,
    failures,
    error: order.length
      ? "Semua AI provider yang tersedia gagal memproses permintaan."
      : "Tidak ada AI provider yang terkonfigurasi."
  };
}
