
import { getAvailableProviders } from "./provider-registry.js";

export function checkProviderHealth(env) {
  const available = getAvailableProviders(env);

  const providers = {
    gemini: Boolean(env.GEMINI_API_KEY),
    openai: Boolean(env.OPENAI_API_KEY),
    cloudflare: Boolean(env.AI)
  };

  return {
    platform: "NEILTzy AI 2027",
    checkedAt: new Date().toISOString(),

    status: available.length > 0
      ? "available"
      : "unavailable",

    availableCount: available.length,

    providers: Object.entries(providers).map(
      ([id, configured]) => ({
        id,
        configured,
        status: configured
          ? "configured"
          : "not_configured"
      })
    )
  };
}
