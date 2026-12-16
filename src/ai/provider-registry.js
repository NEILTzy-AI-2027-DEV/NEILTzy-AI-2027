
import { generateGemini } from "./gemini.js";
import { generateOpenAI } from "./openai.js";
import { generateCloudflare } from "./cloudflare.js";

const PROVIDERS = Object.freeze({
  gemini: {
    name: "Google Gemini",
    enabled: true,
    generate: generateGemini
  },

  openai: {
    name: "OpenAI",
    enabled: true,
    generate: generateOpenAI
  },

  cloudflare: {
    name: "Cloudflare Workers AI",
    enabled: true,
    generate: generateCloudflare
  }
});

export function getProvider(name) {
  return PROVIDERS[name] || null;
}

export function getAvailableProviders(env) {
  return Object.entries(PROVIDERS)
    .filter(([name, provider]) => {
      if (!provider.enabled) return false;

      if (name === "gemini") {
        return Boolean(env.GEMINI_API_KEY);
      }

      if (name === "openai") {
        return Boolean(env.OPENAI_API_KEY);
      }

      if (name === "cloudflare") {
        return Boolean(env.AI);
      }

      return false;
    })
    .map(([id, provider]) => ({
      id,
      name: provider.name,
      enabled: true
    }));
}

export function getProviderNames() {
  return Object.keys(PROVIDERS);
}
