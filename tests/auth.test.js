import test from "node:test";
import assert from "node:assert/strict";
import { authenticateRequest } from "../src/middleware/auth.js";

async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

test("auth rejects missing and malformed session cookies", async () => {
  const env = { DB: { prepare() { throw new Error("DB must not be queried"); } } };
  const missing = await authenticateRequest(new Request("https://unit.test/api/chat"), env);
  assert.equal(missing.authenticated, false);
  assert.equal(missing.response.status, 401);
  const malformed = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Cookie: "neiltzy_session=not-a-token" }
  }), env);
  assert.equal(malformed.authenticated, false);
  assert.equal(malformed.response.status, 401);
  const bearerOnly = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Authorization: "Bearer " + "a".repeat(64) }
  }), env);
  assert.equal(bearerOnly.authenticated, false);
  assert.equal(bearerOnly.response.status, 401);
});

function sessionEnv(expectedHash, accountStatus) {
  return {
    DB: {
      prepare(sql) {
        assert.match(sql, /FROM sessions/);
        assert.match(sql, /JOIN users/);
        assert.match(sql, /account_status/);
        return {
          bind(hash) {
            return {
              async first() {
                return hash === expectedHash
                  ? { session_id: "session-123", user_id: "user-123", name: "Test User", email: "test@example.com", account_status: accountStatus }
                  : null;
              }
            };
          }
        };
      }
    }
  };
}

test("auth accepts a matching unexpired session for an active account", async () => {
  const token = "a".repeat(64);
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Cookie: "neiltzy_session=" + token }
  }), sessionEnv(await tokenHash(token), "active"));
assert.equal(result.authenticated, true);
  assert.equal(result.userId, "user-123");
  assert.equal(result.user.id, "user-123");
  assert.equal(result.user.account_status, "active");
  assert.match(result.tokenHash, /^[a-f0-9]{64}$/);
});

test("auth rejects a valid session when its account is suspended", async () => {
  const token = "b".repeat(64);
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Cookie: "neiltzy_session=" + token }
  }), sessionEnv(await tokenHash(token), "suspended"));
  assert.equal(result.authenticated, false);
  assert.equal(result.response.status, 403);
  const body = await result.response.json();
  assert.equal(body.success, false);
  assert.equal(body.code, "ACCOUNT_SUSPENDED");
  assert.equal(body.blocked, true);
  assert.match(body.error, /Akun ini sedang dibatasi/);
});

test("auth rejects sessions for accounts without an active status", async () => {
  const token = "c".repeat(64);
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Cookie: "neiltzy_session=" + token }
  }), sessionEnv(await tokenHash(token), null));
  assert.equal(result.authenticated, false);
  assert.equal(result.response.status, 403);
});

test("auth rejects unknown or expired sessions", async () => {
  const token = "d".repeat(64);
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Cookie: "neiltzy_session=" + token }
  }), sessionEnv("not-the-token-hash", "active"));
  assert.equal(result.authenticated, false);
  assert.equal(result.response.status, 401);
});
