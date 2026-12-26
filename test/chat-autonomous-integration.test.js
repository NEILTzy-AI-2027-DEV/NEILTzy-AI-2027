import test from "node:test";
import assert from "node:assert/strict";
import { handleChat } from "../src/api/chat.js";

function makeEnv() {
  const guestRows = new Map();
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          if (sql.includes("INSERT OR IGNORE INTO guest_quotas")) {
            const [hash] = args;
            return {
              async run() {
                if (!guestRows.has(hash)) guestRows.set(hash, 0);
                return { meta: { changes: 1 } };
              }
            };
          }
          if (sql.includes("UPDATE guest_quotas")) {
            const [, , hash, limit] = args;
            return {
              async run() {
                const used = guestRows.get(hash) ?? 0;
                if (used >= limit) return { meta: { changes: 0 } };
                guestRows.set(hash, used + 1);
                return { meta: { changes: 1 } };
              }
            };
          }
          if (sql.includes("SELECT guest_hash, messages_used")) {
            const [hash] = args;
            return { async first() { return guestRows.has(hash) ? { guest_hash: hash, messages_used: guestRows.get(hash) } : null; } };
          }
          if (sql.includes("SELECT messages_used")) {
            const [hash] = args;
            return { async first() { return guestRows.has(hash) ? { messages_used: guestRows.get(hash) } : null; } };
          }
          throw new Error("Unexpected guest quota SQL in test: " + sql);
        }
      };
    }
  };
  return {
    DB,
    CHAT_RATE_LIMITER: {
      async limit() { return { success: true }; }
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


test("Guest quota is atomically consumed before AI and the same guest cookie cannot exceed ten attempts", async () => {
  const env = makeEnv();
  let cookie = "";
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const request = new Request("https://neiltzy.test/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {})
      },
      body: JSON.stringify({ message: "Konversi 5 km ke m" })
    });
    const response = await handleChat(request, env, {});
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.guestQuota.used, attempt);
    assert.equal(body.guestQuota.remaining, 10 - attempt);
    if (!cookie) {
      cookie = (response.headers.get("set-cookie") || "").split(";")[0];
      assert.match(cookie, /^neiltzy_guest_token=/);
    }
  }

  const blockedRequest = new Request("https://neiltzy.test/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ message: "Percobaan ke sebelas" })
  });
  const blocked = await handleChat(blockedRequest, env, {});
  const blockedBody = await blocked.json();
  assert.equal(blocked.status, 429);
  assert.equal(blockedBody.code, "GUEST_QUOTA_EXCEEDED");
  assert.equal(blockedBody.guestQuota.remaining, 0);
});

test("Guest chat fails closed when D1 quota storage is unavailable", async () => {
  const env = {
    CHAT_RATE_LIMITER: { async limit() { return { success: true }; } }
  };
  const request = new Request("https://neiltzy.test/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Jalankan prompt" })
  });
  const response = await handleChat(request, env, {});
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.code, "GUEST_QUOTA_UNAVAILABLE");
});
