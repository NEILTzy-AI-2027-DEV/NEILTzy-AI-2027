import test from "node:test";
import assert from "node:assert/strict";
import { handleMultimodal } from "../src/api/multimodal.js";

function makeEnv(result = {}) {
  const calls = [];
  return {
    calls,
    AI: {
      async run(model, input) {
        calls.push({ model, input });
        return result;
      }
    }
  };
}

test("multimodal endpoints reject non-POST methods", async () => {
  const response = await handleMultimodal(new Request("https://example.test", { method: "GET" }), makeEnv(), "image");
  assert.equal(response.status, 405);
});

test("image endpoint validates type and size before inference", async () => {
  const env = makeEnv({ answer: "A screenshot of a game." });
  const invalid = await handleMultimodal(new Request("https://example.test", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: "data:image/svg+xml;base64,PHN2Zz4=" })
  }), env, "image", "user-1");
  assert.equal(invalid.status, 400);
  assert.equal(env.calls.length, 0);

  const valid = await handleMultimodal(new Request("https://example.test", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: "data:image/png;base64,aGVsbG8=", question: "Apa ini?" })
  }), env, "image", "user-1");
  const data = await valid.json();
  assert.equal(valid.status, 200);
  assert.equal(data.modality, "image");
  assert.equal(data.response, "A screenshot of a game.");
  assert.equal(env.calls[0].model, "@cf/moondream/moondream3.1-9B-A2B");
});

test("audio endpoint transcribes Indonesian audio through Whisper", async () => {
  const env = makeEnv({ text: "Halo NEILTzy." });
  const response = await handleMultimodal(new Request("https://example.test", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audio: "aGVsbG8=", mimeType: "audio/mpeg" })
  }), env, "audio", "user-1");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.transcript, "Halo NEILTzy.");
  assert.equal(env.calls[0].model, "@cf/openai/whisper-large-v3-turbo");
  assert.equal(env.calls[0].input.language, "id");
});

test("multimodal endpoint reports missing Workers AI binding", async () => {
  const response = await handleMultimodal(new Request("https://example.test", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
  }), {}, "audio", "user-1");
  assert.equal(response.status, 503);
});
