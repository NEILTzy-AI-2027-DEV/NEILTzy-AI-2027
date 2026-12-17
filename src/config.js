export const PLATFORM_CONFIG = {
  name: "NEILTzy AI",
  version: "2027.2",
  identity: "NEILTzy",
  role: "Coding Intelligence",
  defaultProvider: "cloudflare",
  providers: {
    openai: false,
    gemini: false,
    cloudflare: true
  },
  features: {
    authentication: true,
    chat: true,
    memory: true,
    orchestration: true,
    coding: true,
    programmingKnowledge: true,
    staticCodeInspection: true,
    officialResearchCatalog: true,
    permissionedToolRegistry: true,
    isolatedCodeExecution: false,
    imageUnderstanding: true,
    audioTranscription: true,
    liveWebSearch: true
  }
};

export function getPlatformConfig() {
  return PLATFORM_CONFIG;
}

export function getProviderConfig(env) {
  return {
    // OpenAI and Gemini paid/API routes are deliberately disabled in zero-paid-API mode.
    openai: false,
    gemini: false,
    cloudflare: Boolean(env?.AI)
  };
}
