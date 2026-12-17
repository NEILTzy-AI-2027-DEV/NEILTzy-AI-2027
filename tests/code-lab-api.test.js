import test from "node:test";
import assert from "node:assert/strict";
import { handleCodeLab } from "../src/api/code-lab.js";

function makeEnv() {
  const calls = [];
  return {
    calls,
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            calls.push({sql,args});
            return { async run() { return { success:true }; } };
          }
        };
      }
    }
  };
}

test("code lab endpoint rejects non-POST requests", async () => {
  const response = await handleCodeLab(new Request("https://example.test/api/code-lab", {method:"GET"}), makeEnv(), "user-1");
  assert.equal(response.status, 405);
});

test("code lab endpoint requires audit database", async () => {
  const response = await handleCodeLab(new Request("https://example.test/api/code-lab", {method:"POST",body:JSON.stringify({code:"const a = 1;"})}), {}, "user-1");
  assert.equal(response.status, 503);
});

test("code lab endpoint inspects code and audits metadata without storing source", async () => {
  const env = makeEnv();
  const response = await handleCodeLab(new Request("https://example.test/api/code-lab", {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({language:"javascript",code:"element.innerHTML = userInput;"})}), env, "user-1");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.execution.performed, false);
  assert.equal(data.auditRecorded, true);
  assert.ok(data.findings.some((item) => item.id === "unsafe-html"));
  assert.equal(env.calls.length, 1);
  assert.equal(env.calls[0].args[4].includes("element.innerHTML"), false);
});
