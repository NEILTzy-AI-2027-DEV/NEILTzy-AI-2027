import test from "node:test";
import assert from "node:assert/strict";
import { executeInSandbox, getSandboxStatus } from "../src/core/sandbox-adapter.js";

test("sandbox fails closed when no trusted provider is configured", async () => {
  let called = false;
  const env = { CODE_SANDBOX: { async execute() { called = true; } } };
  const status = getSandboxStatus(env);
  assert.equal(status.executionEnabled, false);
  const result = await executeInSandbox(env, { code: "1 + 1" });
  assert.equal(result.status, 503);
  assert.equal(result.code, "SANDBOX_NOT_CONFIGURED");
  assert.equal(called, false);
});

test("sandbox validates input before calling provider", async () => {
  let called = false;
  const env = { CODE_SANDBOX_TRUSTED: "true", CODE_SANDBOX: { async execute() { called = true; } } };
  assert.equal((await executeInSandbox(env, { code: "" })).status, 400);
  assert.equal((await executeInSandbox(env, { code: "x", language: "bash" })).status, 400);
  assert.equal((await executeInSandbox(env, { code: "x".repeat(50001) })).status, 413);
  assert.equal(called, false);
});

test("sandbox passes restrictive execution contract only to explicitly trusted provider", async () => {
  let received;
  const env = {
    CODE_SANDBOX_TRUSTED: "true",
    CODE_SANDBOX: { async execute(input) { received = input; return { stdout: "2" }; } }
  };
  const result = await executeInSandbox(env, { code: "1 + 1", language: "javascript" });
  assert.equal(result.success, true);
  assert.equal(received.network, false);
  assert.equal(received.credentials, false);
  assert.equal(received.ephemeralFilesystem, true);
  assert.equal(received.limits.timeoutMs, 10000);
});

test("sandbox never exposes provider exception details", async () => {
  const env = { CODE_SANDBOX_TRUSTED: "true", CODE_SANDBOX: { async execute() { throw new Error("secret internals"); } } };
  const result = await executeInSandbox(env, { code: "1" });
  assert.equal(result.status, 502);
  assert.doesNotMatch(result.error, /secret internals/);
});
