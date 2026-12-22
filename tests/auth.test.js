import test from "node:test";
import assert from "node:assert/strict";
import { authenticateRequest } from "../src/middleware/auth.js";
import { handleAuth } from "../src/api/auth.js";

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


function logoutEnv(initialSessions = new Map(), options = {}) {
  const sessions = new Map(initialSessions);
  let rateLimitCalls = 0;
  const failingLimiter = {
    async limit() {
      rateLimitCalls += 1;
      return { success: false };
    }
  };
  const env = {
    ACCOUNT_API_RATE_LIMITER: failingLimiter,
    AUTH_RATE_LIMITER: failingLimiter,
    DB: {
      prepare(sql) {
        const normalized = sql.replace(/\\s+/g, " ").trim();
        if (normalized.startsWith("DELETE FROM sessions WHERE token_hash = ?")) {
          return {
            bind(hash) {
              return {
                async run() {
                  if (options.failDelete) throw new Error("D1 delete failed");
                  sessions.delete(hash);
                  return { success: true };
                }
              };
            }
          };
        }
        if (normalized.includes("FROM sessions") && normalized.includes("JOIN users")) {
          return {
            bind(hash, now) {
              return {
                async first() {
                  const session = sessions.get(hash);
                  return session && session.expires_at > now ? session : null;
                }
              };
            }
          };
        }
        throw new Error("Unexpected D1 query: " + normalized);
      }
    }
  };
  return { env, sessions, getRateLimitCalls: () => rateLimitCalls };
}

function logoutRequest(token) {
  const headers = { "Content-Type": "application/json" };
  if (token !== undefined) headers.Cookie = "neiltzy_session=" + token;
  return new Request("https://unit.test/api/auth", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "logout" })
  });
}

test("logout revokes the D1 session, clears the cookie, and rejects the same cookie afterwards", async () => {
  const token = "e".repeat(64);
  const hash = await tokenHash(token);
  const { env, sessions, getRateLimitCalls } = logoutEnv(new Map([[hash, {
    session_id: "session-logout",
    user_id: "user-logout",
    name: "Test User",
    email: "test@example.com",
    account_status: "active",
    expires_at: new Date(Date.now() + 60_000).toISOString()
  }]]));

  const response = await handleAuth(logoutRequest(token), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
  assert.equal(sessions.has(hash), false);
  assert.match(response.headers.get("set-cookie") || "", /neiltzy_session=;.*Max-Age=0/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(getRateLimitCalls(), 0, "logout must not be blocked by rate-limit exhaustion");

  const afterLogout = await authenticateRequest(new Request("https://unit.test/api/chat", {
    headers: { Cookie: "neiltzy_session=" + token }
  }), env);
  assert.equal(afterLogout.authenticated, false);
  assert.equal(afterLogout.response.status, 401);
});

test("logout clears missing or malformed stale cookies without requiring D1", async () => {
  for (const token of [undefined, "not-a-valid-token"]) {
    const headers = { "Content-Type": "application/json" };
    if (token !== undefined) headers.Cookie = "neiltzy_session=" + token;
    const request = new Request("https://unit.test/api/auth", {
      method: "POST",
      headers,
      body: JSON.stringify({ action: "logout" })
    });
    const response = await handleAuth(request, {
      ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: false }; } },
      AUTH_RATE_LIMITER: { async limit() { return { success: false }; } }
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).success, true);
    assert.match(response.headers.get("set-cookie") || "", /neiltzy_session=;.*Max-Age=0/i);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});

test("logout preserves the cookie when D1 cannot revoke a valid session", async () => {
  const token = "f".repeat(64);
  const { env } = logoutEnv(new Map(), { failDelete: true });
  const response = await handleAuth(logoutRequest(token), env);
  assert.equal(response.status, 500);
  assert.equal((await response.json()).success, false);
  assert.equal(response.headers.get("set-cookie"), null);
});
