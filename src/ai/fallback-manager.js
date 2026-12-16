
import { getProviderConfig } from "../config.js";

const PROVIDERS = [
  "gemini",
  "openai",
  "cloudflare"
];

export function getFallbackProviders({
  env,
  primaryProvider
}) {
  const config = getProviderConfig(env);

  return PROVIDERS.filter((provider) => {
    return (
      provider !== primaryProvider &&
      Boolean(config[provider])
    );
  });
}

export async function executeWithFallback({
  message,
  env,
  primaryProvider,
  providerFunctions,
  systemPrompt = ""
}) {
  if (!message || typeof message !== "string") {
    throw new Error("Pesan tidak valid.");
  }

  const availableProviders = getFallbackProviders({
    env,
    primaryProvider
  });

  const order = [
    primaryProvider,
    ...availableProviders
  ];

  const attempted = [];

  for (const provider of order) {
    const execute = providerFunctions[provider];

    if (!execute) continue;

    attempted.push(provider);

    try {
      const response = await execute({
        message,
        env,
        systemPrompt
      });

      if (!response) {
        throw new Error("Respons kosong.");
      }

      return {
        success: true,
        provider,
        response,
        attempted
      };

    } catch (error) {
      console.error(
        `Provider ${provider} gagal:`,
        error
      );
    }
  }

  return {
    success: false,
    provider: null,
    response: null,
    attempted,
    error: "Semua AI provider yang tersedia gagal."
  };
}
