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
        assert.match(sql, /FROM sessions/);
        return {
          bind(hash) {
            return {
              async first() {
                return hash === expectedHash ? { user_id: "user-123" } : null;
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
