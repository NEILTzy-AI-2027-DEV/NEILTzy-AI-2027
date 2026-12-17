export const PLATFORM_CONFIG = {
  name: "NEILTzy AI",
  version: "2027.1",
  identity: "NEILTzy",
  role: "Central AI Intelligence",
  defaultProvider: "openai",
  providers: {
    openai: true,
    gemini: true,
    cloudflare: true
  },
  features: {
    authentication: true,
    chat: true,
    memory: true,
    orchestration: true
  }
};

export function getPlatformConfig() {
  return PLATFORM_CONFIG;
}

export function getProviderConfig(env) {
  return {
    openai: Boolean(env?.OPENAI_API_KEY),
    gemini: Boolean(env?.GEMINI_API_KEY),
    cloudflare: Boolean(env?.AI)
  };
}
