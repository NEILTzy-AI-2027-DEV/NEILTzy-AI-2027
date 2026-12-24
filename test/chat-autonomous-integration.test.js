import test from "node:test";
import assert from "node:assert/strict";
import { handleChat } from "../src/api/chat.js";

function makeEnv() {
  const guestRows = new Map();
  return {
    CHAT_RATE_LIMITER: {
      async limit() { return { success: true }; }
    },
    DB: {
      prepare(sql) {
        let values = [];
        return {
          bind(...args) { values = args; return this; },
          async run() {
            if (/INSERT OR IGNORE INTO guest_quotas/i.test(sql)) {
              if (!guestRows.has(values[0])) {
                guestRows.set(values[0], 0);
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            }
            if (/UPDATE guest_quotas/i.test(sql)) {
              const hash = values[2];
              const limit = values[3];
              const used = guestRows.get(hash) || 0;
              if (used < limit) {
                guestRows.set(hash, used + 1);
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            }
            return { meta: { changes: 0 } };
          },
          async first() {
            const used = guestRows.get(values[0]);
            return used === undefined ? null : { messages_used: used };
          }
        };
      }
    }
  };
}

async function postChat(message) {
  const request = new Request("https://neiltzy.test/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message })
  });
  const response = await handleChat(request, makeEnv(), {});
  return { status: response.status, body: await response.json() };
}

test("AI Chat answers a unit conversion through the internal engine without a provider", async () => {
  const result = await postChat("Konversi 5 km ke m");
  assert.equal(result.status, 200);
  assert.equal(result.body.provider, "internal");
  assert.equal(result.body.autonomous.execution.providerUsed, false);
  assert.equal(result.body.response, "5 km = 5000 m");
  assert.deepEqual(result.body.guestQuota, { limit: 10, used: 1, remaining: 9 });
});

test("AI Chat evaluates boolean logic internally without a provider", async () => {
  const result = await postChat("logika: A AND NOT B; fakta: A");
  assert.equal(result.status, 200);
  assert.equal(result.body.provider, "internal");
  assert.equal(result.body.autonomous.execution.providerUsed, false);
  assert.equal(result.body.autonomous.execution.capability, "boolean_logic");
  assert.match(result.body.response, /BENAR/);
});

test("AI Chat returns static code diagnostics as metadata and does not execute submitted code", async () => {
  const result = await postChat("Tolong periksa kode ini:\n" + String.fromCharCode(96).repeat(3) + "js\nfunction x( { return eval(input); }\n" + String.fromCharCode(96).repeat(3));
  assert.equal(result.status, 200);
  assert.equal(result.body.autonomous.execution.codeWasExecuted, false);
  assert.equal(result.body.autonomous.execution.codeDiagnostics, "issues_found");
});
