import test from "node:test";
import assert from "node:assert/strict";
import { authenticateRequest } from "../src/middleware/auth.js";

async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

test("auth rejects missing and malformed bearer tokens", async () => {
  const env = { DB: { prepare() { throw new Error("DB must not be queried"); } } };
  const missing = await authenticateRequest(new Request("https://unit.test/api/chat"), env);
  assert.equal(missing.authenticated, false);
  assert.equal(missing.response.status, 401);

  const malformed = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Authorization: "Bearer not-a-token" }
  }), env);
  assert.equal(malformed.authenticated, false);
  assert.equal(malformed.response.status, 401);
});

test("auth accepts only a matching unexpired database session", async () => {
  const token = "a".repeat(64);
  const expectedHash = await tokenHash(token);
  const env = {
    DB: {
      prepare(sql) {
        assert.match(sql, /FROM sessions/);\n        assert.match(sql, /JOIN users/);
        return {
          bind(hash) {
            return {
              async first() {
                return hash === expectedHash ? { user_id: "user-123", account_status: "active" } : null;
              }
            };
          }
        };
      }
    }
  };
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.deepEqual(result, { authenticated: true, userId: "user-123" });
});

\ntest("auth rejects a valid session when its account is suspended", async () => {
  const token = "b".repeat(64);
  const expectedHash = await tokenHash(token);
  const env = {
    DB: {
      prepare(sql) {
        assert.match(sql, /JOIN users/);
        assert.match(sql, /account_status/);
        return { bind(hash) { return { async first() {
          return hash === expectedHash ? { user_id: "user-123", account_status: "suspended" } : null;
        } }; } };
      }
    }
  };
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.authenticated, false);
  assert.equal(result.response.status, 403);
  const body = await result.response.json();
  assert.equal(body.code, "ACCOUNT_SUSPENDED");
  assert.equal(body.blocked, true);
});

test("auth rejects sessions for accounts without an active status", async () => {
  const token = "c".repeat(64);
  const expectedHash = await tokenHash(token);
  const env = { DB: { prepare() { return { bind(hash) { return { async first() {
    return hash === expectedHash ? { user_id: "user-123", account_status: null } : null;
  } }; } }; } } };
  const result = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.authenticated, false);
  assert.equal(result.response.status, 403);
});
