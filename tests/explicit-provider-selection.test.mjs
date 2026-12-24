import test from "node:test";
import assert from "node:assert/strict";
import { executeWithFallback } from "../src/ai/fallback-manager.js";
import { orchestrate } from "../src/core/orchestrator.js";

test("explicit Gemini selection never silently falls back to Cloudflare", async () => {
  const called = [];
  const result = await executeWithFallback({
    message: "Explain closures",
    env: { GEMINI_API_KEY: "configured", AI: {} },
    primaryProvider: "gemini",
    strictProvider: true,
    providerFunctions: {
      gemini: async () => {
        called.push("gemini");
        throw new Error("Gemini temporarily unavailable");
      },
      cloudflare: async () => {
        called.push("cloudflare");
        return "Cloudflare response";
      }
    }
  });

  assert.equal(result.success, false);
  assert.deepEqual(called, ["gemini"]);
  assert.deepEqual(result.attempted, ["gemini"]);
});

test("explicit Gemini selection fails clearly when its API key is unavailable", async () => {
  await assert.rejects(
    () => orchestrate({
      message: "Explain closures",
      env: { AI: {} },
      preferredProvider: "gemini",
      strictProvider: true
    }),
    (error) => error.code === "SELECTED_PROVIDER_UNAVAILABLE"
      && /gemini/i.test(error.message)
  );
});

test("Auto mode retains provider fallback behavior", async () => {
  const called = [];
  const result = await executeWithFallback({
    message: "Explain closures",
    env: { GEMINI_API_KEY: "configured", AI: {} },
    primaryProvider: "gemini",
    providerFunctions: {
      gemini: async () => {
        called.push("gemini");
        throw new Error("Gemini temporarily unavailable");
      },
      cloudflare: async () => {
        called.push("cloudflare");
        return "Cloudflare fallback response";
      }
    }
  });

  assert.equal(result.success, true);
  assert.equal(result.provider, "cloudflare");
  assert.deepEqual(called, ["gemini", "cloudflare"]);
});
