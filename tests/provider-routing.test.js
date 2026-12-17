import test from "node:test";
import assert from "node:assert/strict";
import { orchestrate } from "../src/core/orchestrator.js";
import { executeWithFallback } from "../src/ai/fallback-manager.js";

test("coding tasks use Cloudflare Workers AI without paid API keys", async () => {
  const env = { AI: { run() {} } };
  const result = await orchestrate({ message: "debug this JavaScript error", env });
  assert.equal(result.provider, "cloudflare");
  assert.deepEqual(result.providerOrder, ["cloudflare"]);
});

test("OpenAI and Gemini selections are ignored in zero-paid-API mode", async () => {
  const env = {
    OPENAI_API_KEY: "must-not-be-used",
    GEMINI_API_KEY: "must-not-be-used",
    AI: { run() {} }
  };
  const result = await orchestrate({
    message: "hello",
    env,
    preferredProvider: "openai"
  });
  assert.equal(result.provider, "cloudflare");
  assert.deepEqual(result.providerOrder, ["cloudflare"]);
});

test("fallback proceeds to the next configured provider after failure", async () => {
  const calls = [];
  const result = await executeWithFallback({
    message: "hello",
    env: { AI: {} },
    primaryProvider: "cloudflare",
    providerOrder: ["cloudflare"],
    providerFunctions: {
      cloudflare: async () => { calls.push("cloudflare"); return "Recovered response"; }
    }
  });
  assert.equal(result.success, true);
  assert.equal(result.provider, "cloudflare");
  assert.equal(result.response, "Recovered response");
  assert.deepEqual(calls, ["cloudflare"]);
});

test("fallback does not call providers without an AI binding", async () => {
  const result = await executeWithFallback({
    message: "hello",
    env: {},
    primaryProvider: "cloudflare",
    providerOrder: ["cloudflare"],
    providerFunctions: {
      cloudflare: async () => "should not run"
    }
  });
  assert.equal(result.success, false);
  assert.deepEqual(result.attempted, []);
  assert.equal(result.error, "Tidak ada AI provider yang terkonfigurasi.");
});
