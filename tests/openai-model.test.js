import test from "node:test";
import assert from "node:assert/strict";
import { generateOpenAI } from "../src/ai/openai.js";

test("uses GPT-6.3 Astra by default with Responses API reasoning", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({
      output: [{ content: [{ type: "output_text", text: "Astra ready" }] }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await generateOpenAI({
      message: "Hello NEILTzy",
      env: { OPENAI_API_KEY: "test-key" },
      systemPrompt: "Be helpful"
    });
    assert.equal(result, "Astra ready");
    assert.equal(request.url, "https://api.openai.com/v1/responses");
    assert.equal(request.body.model, "gpt-6.3-astra");
    assert.deepEqual(request.body.reasoning, { effort: "medium" });
    assert.equal(request.body.max_output_tokens, 4096);
    assert.equal(request.body.input, "Hello NEILTzy");
    assert.equal(request.options.headers.Authorization, "Bearer test-key");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("allows an explicit OPENAI_MODEL override", async () => {
  const originalFetch = globalThis.fetch;
  let requestBody;
  globalThis.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ output_text: "Override works" }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };
  try {
    const result = await generateOpenAI({
      message: "test",
      env: { OPENAI_API_KEY: "test-key", OPENAI_MODEL: "gpt-6.2-sol" }
    });
    assert.equal(result, "Override works");
    assert.equal(requestBody.model, "gpt-6.2-sol");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fails clearly when OpenAI credentials are missing", async () => {
  await assert.rejects(
    generateOpenAI({ message: "test", env: {} }),
    /OpenAI API key belum dikonfigurasi/
  );
});

test("surfaces API errors without treating them as successful responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { message: "model not available for this project" }
  }), { status: 404, headers: { "Content-Type": "application/json" } });
  try {
    await assert.rejects(
      generateOpenAI({ message: "test", env: { OPENAI_API_KEY: "test-key" } }),
      /HTTP 404/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
