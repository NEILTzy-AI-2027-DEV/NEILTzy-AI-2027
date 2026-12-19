import test from "node:test";
import assert from "node:assert/strict";
import { generateNeiltzyModel } from "../src/ai/neiltzy-model.js";

const baseEnv = {
  NEILTZY_MODEL_ENDPOINT: "https://inference.example.com/v1/chat/completions",
  NEILTZY_MODEL_API_KEY: "test-secret",
  NEILTZY_MODEL_NAME: "neiltzy-test"
};

test("self-hosted model adapter sends a compatible request and returns text", async () => {
  let request;
  const result = await generateNeiltzyModel({
    message: "Jelaskan logika AND",
    systemPrompt: "Jawab dalam Bahasa Indonesia.",
    env: baseEnv,
    fetchImpl: async (url, options) => {
      request = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({
        choices: [{ message: { content: "AND bernilai benar jika semua kondisi benar." } }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
  });

  assert.equal(result, "AND bernilai benar jika semua kondisi benar.");
  assert.equal(request.url, baseEnv.NEILTZY_MODEL_ENDPOINT);
  assert.equal(request.options.headers.Authorization, "Bearer test-secret");
  assert.equal(request.body.model, "neiltzy-test");
  assert.equal(request.body.messages[0].role, "system");
  assert.equal(request.body.messages[1].content, "Jelaskan logika AND");
});

test("self-hosted model adapter rejects missing endpoint and credentials", async () => {
  await assert.rejects(
    generateNeiltzyModel({ message: "Halo", env: {} }),
    /endpoint is not configured/
  );
  await assert.rejects(
    generateNeiltzyModel({
      message: "Halo",
      env: { NEILTZY_MODEL_ENDPOINT: baseEnv.NEILTZY_MODEL_ENDPOINT }
    }),
    /API_KEY is not configured/
  );
});

test("self-hosted model adapter rejects insecure endpoint URLs", async () => {
  await assert.rejects(
    generateNeiltzyModel({
      message: "Halo",
      env: { ...baseEnv, NEILTZY_MODEL_ENDPOINT: "http://inference.example.com/v1/chat/completions" }
    }),
    /must use HTTPS/
  );
});

test("self-hosted model adapter reports endpoint failures and empty output", async () => {
  await assert.rejects(
    generateNeiltzyModel({
      message: "Halo",
      env: baseEnv,
      fetchImpl: async () => new Response("unavailable", { status: 503 })
    }),
    /HTTP 503/
  );

  await assert.rejects(
    generateNeiltzyModel({
      message: "Halo",
      env: baseEnv,
      fetchImpl: async () => new Response(JSON.stringify({ choices: [] }), { status: 200 })
    }),
    /no supported text output/
  );
});
