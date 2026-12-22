import test from "node:test";
import assert from "node:assert/strict";
import { handleAuth } from "../src/api/auth.js";

async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

test("session heartbeat touches a valid D1 session and reports online", async () => {
  const token = "a".repeat(64);
  const expectedHash = await tokenHash(token);
  let activityWrite = null;
  const env = {
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: {
      prepare(sql) {
        if (/FROM sessions s\s+JOIN users u/.test(sql)) {
          return {
            bind(hash) {
              return {
                async first() {
                  assert.equal(hash, expectedHash);
                  return {
                    user_id: "user-1",
                    name: "Test User",
                    email: "test@example.com",
                    account_status: "active",
                    session_id: "session-1"
                  };
                }
              };
            }
          };
        }
        if (sql.includes("INSERT OR REPLACE INTO session_activity")) {
          return {
            bind(sessionId, lastSeenAt) {
              return {
                async run() {
                  activityWrite = { sessionId, lastSeenAt };
                  return { success: true };
                }
              };
            }
          };
        }
        throw new Error("Unexpected SQL: " + sql);
      }
    }
  };

  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "neiltzy_session=" + token },
    body: JSON.stringify({ action: "heartbeat" })
  }), env);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.status, "authenticated");
  assert.equal(payload.online, true);
  assert.equal(payload.user.id, "user-1");
  assert.equal(typeof payload.lastSeenAt, "string");
  assert.equal(payload.token, undefined);
  const sessionCookie = response.headers.get("Set-Cookie") || "";
  assert.match(sessionCookie, /^neiltzy_session=/);
  assert.match(sessionCookie, /HttpOnly/i);
  assert.match(sessionCookie, /Secure/i);
  assert.match(sessionCookie, /SameSite=Lax/i);
  assert.match(sessionCookie, /Max-Age=604800/i);
  assert.deepEqual(activityWrite.sessionId, "session-1");
  assert.equal(activityWrite.lastSeenAt, payload.lastSeenAt);
});

test("session heartbeat rejects an invalid token before querying D1", async () => {
  const env = {
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: { prepare() { throw new Error("D1 must not be queried"); } }
  };
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "heartbeat", token: "a".repeat(64) })
  }), env);
  assert.equal(response.status, 401);
});


test("session heartbeat blocks a suspended account", async () => {
  const token = "b".repeat(64);
  const expectedHash = await tokenHash(token);
  const env = {
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: {
      prepare(sql) {
        if (/FROM sessions s\s+JOIN users u/.test(sql)) {
          return { bind(hash) { return { async first() {
            assert.equal(hash, expectedHash);
            return {
              user_id: "user-2", name: "Suspended User", email: "suspended@example.com",
              account_status: "suspended", session_id: "session-2"
            };
          } }; } };
        }
        throw new Error("Session activity must not be updated for a suspended account");
      }
    }
  };
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "neiltzy_session=" + token },
    body: JSON.stringify({ action: "heartbeat" })
  }), env);
  const payload = await response.json();
  assert.equal(response.status, 403);
  assert.equal(payload.blocked, true);
  assert.equal(payload.code, "ACCOUNT_SUSPENDED");
});


test("session verification prefers the canonical cookie over a stale client token", async () => {
  const cookieToken = "a".repeat(64);
  const staleBodyToken = "b".repeat(64);
  const expectedHash = await tokenHash(cookieToken);
  let activityWrite = null;
  const env = {
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: {
      prepare(sql) {
        if (/FROM sessions s\s+JOIN users u/.test(sql)) {
          return { bind(hash) { return { async first() {
            assert.equal(hash, expectedHash);
            return {
              user_id: "user-cookie", name: "Cookie User", email: "cookie@example.com",
              account_status: "active", session_id: "session-cookie"
            };
          } }; } };
        }
        if (sql.includes("INSERT OR REPLACE INTO session_activity")) {
          return { bind(sessionId, lastSeenAt) { return { async run() {
            activityWrite = { sessionId, lastSeenAt };
            return { success: true };
          } }; } };
        }
        throw new Error("Unexpected SQL: " + sql);
      }
    }
  };
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: "neiltzy_session=" + cookieToken
    },
    body: JSON.stringify({ action: "session", token: staleBodyToken })
  }), env);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.user.id, "user-cookie");
  assert.deepEqual(activityWrite.sessionId, "session-cookie");
  assert.match(response.headers.get("Set-Cookie") || "", new RegExp("^neiltzy_session=" + cookieToken));
});

test("session verification does not fall back to a body token when a malformed cookie is present", async () => {
  const env = {
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: { prepare() { throw new Error("D1 must not be queried for a malformed canonical cookie"); } }
  };
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: "neiltzy_session=malformed"
    },
    body: JSON.stringify({ action: "session", token: "c".repeat(64) })
  }), env);
  assert.equal(response.status, 401);
});
