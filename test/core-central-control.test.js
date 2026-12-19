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
