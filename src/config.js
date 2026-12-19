export const PLATFORM_CONFIG = {
  name: "NEILTzy AI",
  version: "2027.1",
  identity: "NEILTzy",
  role: "Central AI Intelligence",
  defaultProvider: "neiltzy",
  providers: {
    neiltzy: true,
    gemini: true,
    openai: true,
    cloudflare: true
  },
  features: {
    authentication: true,
    chat: true,
    memory: true,
    orchestration: true,
    selfHostedModelRuntime: true
  }
};

export function getPlatformConfig() {
  return PLATFORM_CONFIG;
}

export function getProviderConfig(env) {
  return {
    // NEILTzy is available only when its separately hosted inference endpoint
    // and credential are both configured. This does not imply model weights
    // are running inside the Cloudflare Worker.
    neiltzy: Boolean(env.NEILTZY_MODEL_ENDPOINT && env.NEILTZY_MODEL_API_KEY),
    gemini: Boolean(env.GEMINI_API_KEY),
    openai: Boolean(env.OPENAI_API_KEY),
    cloudflare: Boolean(env.AI)
  };
}
