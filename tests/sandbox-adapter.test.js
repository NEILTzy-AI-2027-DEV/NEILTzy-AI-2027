import test from "node:test";
import assert from "node:assert/strict";
import { executeInSandbox, getSandboxStatus } from "../src/core/sandbox-adapter.js";

test("sandbox fails closed when no isolated provider is bound", async () => {
  const result = await executeInSandbox({}, { code: "console.log('unsafe')" });
  assert.equal(result.success, false);
  assert.equal(result.status, 503);
  assert.equal(result.code, "SANDBOX_NOT_CONFIGURED");
  assert.equal(getSandboxStatus({}).executionEnabled, false);
});

test("sandbox rejects invalid languages and oversized code before provider calls", async () => {
  let calls = 0;
  const env = { CODE_SANDBOX: { async execute() { calls++; return { ok: true }; } } };
  const language = await executeInSandbox(env, { code: "print(1)", language: "bash" });
  const size = await executeInSandbox(env, { code: "x".repeat(50001) });
  assert.equal(language.status, 400);
  assert.equal(size.status, 413);
  assert.equal(calls, 0);
});

test("sandbox adapter enforces network-off and execution limits", async () => {
  let payload;
  const env = { CODE_SANDBOX: { async execute(input) { payload = input; return { stdout: "ok" }; } } };
  const result = await executeInSandbox(env, { code: "print('ok')", language: "python", jobId: "job-test" });
  assert.equal(result.success, true);
  assert.equal(payload.network, false);
  assert.equal(payload.limits.timeoutMs, 10000);
  assert.equal(payload.limits.memoryMb, 128);
});
