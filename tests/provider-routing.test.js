import test from "node:test";
import assert from "node:assert/strict";
import { orchestrate } from "../src/core/orchestrator.js";
import { executeWithFallback } from "../src/ai/fallback-manager.js";

test("coding tasks prioritize OpenAI then Gemini then Cloudflare", async () => {
  const env = { OPENAI_API_KEY: "configured", GEMINI_API_KEY: "configured", AI: {} };
  const result = await orchestrate({ message: "debug this JavaScript error", env });
  assert.equal(result.provider, "openai");
  assert.deepEqual(result.providerOrder, ["openai", "gemini", "cloudflare"]);
});

test("selected provider is prioritized only when configured", async () => {
  const env = { GEMINI_API_KEY: "configured", AI: {} };
  const result = await orchestrate({
    message: "hello",
    env,
    preferredProvider: "openai"
  });
  assert.equal(result.provider, "gemini");
  assert.deepEqual(result.providerOrder, ["gemini", "cloudflare"]);
});

test("fallback proceeds to the next configured provider after failure", async () => {
  const calls = [];
  const result = await executeWithFallback({
    message: "hello",
    env: { GEMINI_API_KEY: "configured", OPENAI_API_KEY: "configured" },
    primaryProvider: "gemini",
    providerOrder: ["gemini", "openai"],
    providerFunctions: {
      gemini: async () => { calls.push("gemini"); throw new Error("temporary failure"); },
      openai: async () => { calls.push("openai"); return "Recovered response"; },
      cloudflare: async () => { calls.push("cloudflare"); return "unused"; }
    }
  });
  assert.equal(result.success, true);
  assert.equal(result.provider, "openai");
  assert.equal(result.response, "Recovered response");
  assert.deepEqual(calls, ["gemini", "openai"]);
  assert.deepEqual(result.attempted, ["gemini", "openai"]);
  assert.equal(result.failures[0].provider, "gemini");
});

test("fallback does not call providers without credentials or bindings", async () => {
  const result = await executeWithFallback({
    message: "hello",
    env: {},
    primaryProvider: "gemini",
    providerOrder: ["gemini", "openai", "cloudflare"],
    providerFunctions: {
      gemini: async () => "should not run",
      openai: async () => "should not run",
      cloudflare: async () => "should not run"
    }
  });
  assert.equal(result.success, false);
  assert.deepEqual(result.attempted, []);
  assert.equal(result.error, "Tidak ada AI provider yang terkonfigurasi.");
});
