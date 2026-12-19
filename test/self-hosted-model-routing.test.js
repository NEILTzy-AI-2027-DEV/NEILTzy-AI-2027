import test from "node:test";
import assert from "node:assert/strict";
import { getProviderConfig } from "../src/config.js";
import { orchestrate } from "../src/core/orchestrator.js";
import { executeWithFallback } from "../src/ai/fallback-manager.js";

test("NEILTzy model is available only with endpoint and API key", () => {
  assert.equal(getProviderConfig({ NEILTZY_MODEL_ENDPOINT: "https://model.example/v1/chat/completions" }).neiltzy, false);
  assert.equal(getProviderConfig({
    NEILTZY_MODEL_ENDPOINT: "https://model.example/v1/chat/completions",
    NEILTZY_MODEL_API_KEY: "secret"
  }).neiltzy, true);
});

test("orchestrator selects the self-hosted NEILTzy model before external providers", async () => {
  const result = await orchestrate({
    message: "Jelaskan konsep algoritma secara rinci",
    env: {
      NEILTZY_MODEL_ENDPOINT: "https://model.example/v1/chat/completions",
      NEILTZY_MODEL_API_KEY: "secret",
      OPENAI_API_KEY: "openai-secret",
      GEMINI_API_KEY: "gemini-secret"
    }
  });

  assert.equal(result.provider, "neiltzy");
  assert.equal(result.decision.strategy, "neiltzy_self_hosted_model_first");
});

test("orchestrator remains operable with external providers when self-hosted model is absent", async () => {
  const result = await orchestrate({
    message: "Halo",
    env: { GEMINI_API_KEY: "gemini-secret" }
  });

  assert.equal(result.provider, "gemini");
  assert.equal(result.decision.selfHostedModelAvailable, false);
});

test("fallback manager tries external provider when self-hosted model fails", async () => {
  const result = await executeWithFallback({
    message: "Halo",
    env: {
      NEILTZY_MODEL_ENDPOINT: "https://model.example/v1/chat/completions",
      NEILTZY_MODEL_API_KEY: "secret",
      OPENAI_API_KEY: "openai-secret"
    },
    primaryProvider: "neiltzy",
    providerFunctions: {
      neiltzy: async () => { throw new Error("self-hosted unavailable"); },
      openai: async () => "fallback response"
    }
  });

  assert.equal(result.success, true);
  assert.equal(result.provider, "openai");
  assert.deepEqual(result.attempted, ["neiltzy", "openai"]);
});
