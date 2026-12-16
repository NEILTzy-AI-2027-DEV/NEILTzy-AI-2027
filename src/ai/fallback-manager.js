
import { getProvider } from "./provider-registry.js";

const PROVIDER_ORDER = [
  "gemini",
  "openai",
  "cloudflare"
];

export async function runWithFallback({
  message,
  env,
  preferredProvider,
  systemPrompt = ""
}) {
  const order = [
    preferredProvider,
    ...PROVIDER_ORDER
  ].filter(Boolean);

  const uniqueOrder = [...new Set(order)];
  const attempts = [];

  for (const providerName of uniqueOrder) {
    const provider = getProvider(providerName);

    if (!provider) {
      attempts.push({
        provider: providerName,
        status: "unknown_provider"
      });
      continue;
    }

    try {
      const result = await provider.generate({
        message,
        env,
        systemPrompt
      });

      if (
        typeof result !== "string" ||
        !result.trim()
      ) {
        throw new Error("Provider returned an empty response.");
      }

      return {
        success: true,
        authority: "NEILTzy Core",
        provider: providerName,
        response: result,
        attempts
      };

    } catch (error) {
      console.error(
        `Provider ${providerName} failed:`,
        error.message
      );

      attempts.push({
        provider: providerName,
        status: "failed"
      });
    }
  }

  throw new Error(
    "Semua AI Provider gagal memproses permintaan."
  );
}
