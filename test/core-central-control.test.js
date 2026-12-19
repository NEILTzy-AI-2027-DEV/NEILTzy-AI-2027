import test from "node:test";
import assert from "node:assert/strict";
import { runNeiltzyCore } from "../src/core/neiltzy-core.js";

test("all deterministic chat requests are controlled by NEILTzy Core", async () => {
  const result = await runNeiltzyCore({
    message: "Hitung 2 + 2",
    env: {}
  });

  assert.equal(result.authority, "NEILTzy Core");
  assert.equal(result.provider, "internal");
  assert.equal(result.success, true);
  assert.match(result.response, /2\s*\+\s*2\s*=\s*4/);
  assert.equal(result.corePipeline.workflowStatus, "completed");
  assert.equal(result.trainingPerformed, false);
});

test("code requests use the registered static analyzer without executing user code", async () => {
  const fence = String.fromCharCode(96).repeat(3);
  const result = await runNeiltzyCore({
    message: "Tolong analisis kode ini:\n" + fence + "js\nconst answer = 42;\n" + fence,
    env: {}
  });

  assert.equal(result.authority, "NEILTzy Core");
  assert.equal(result.provider, "internal");
  assert.equal(result.codeDiagnostics.executed, false);
  assert.match(result.response, /Kode tidak dijalankan/);
  assert.equal(result.corePipeline.workflowStatus, "completed");
});

test("Core rejects empty requests before workflow execution", async () => {
  await assert.rejects(
    () => runNeiltzyCore({ message: " ", env: {} }),
    /Pesan tidak valid/
  );
});


test("Core automatically falls back to OpenAI when the primary Gemini provider fails", async () => {
  const originalFetch = globalThis.fetch;
  const attemptedUrls = [];
  globalThis.fetch = async (url) => {
    attemptedUrls.push(String(url));
    if (String(url).includes("generativelanguage.googleapis.com")) {
      return Response.json({ error: { message: "temporary upstream failure" } }, { status: 503 });
    }
    if (String(url).includes("api.openai.com")) {
      return Response.json({
        output: [{ content: [{ type: "output_text", text: "Balasan cadangan berhasil." }] }]
      });
    }
    throw new Error("Unexpected provider endpoint");
  };

  try {
    const result = await runNeiltzyCore({
      message: "Halo, apakah kamu aktif?",
      env: {
        GEMINI_API_KEY: "test-gemini-key",
        OPENAI_API_KEY: "test-openai-key"
      }
    });

    assert.equal(result.success, true);
    assert.equal(result.provider, "openai");
    assert.deepEqual(result.attemptedProviders, ["gemini", "openai"]);
    assert.match(result.response, /Balasan cadangan berhasil/);
    assert.equal(attemptedUrls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
