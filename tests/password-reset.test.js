import test from "node:test";
import assert from "node:assert/strict";
import { handleAuth } from "../src/api/auth.js";

const email = "person@example.com";
const validPassword = "NewSecurePass123!";

function rateLimiters() {
  const allow = { async limit() { return { success: true }; } };
  return { AUTH_RATE_LIMITER: allow, ACCOUNT_API_RATE_LIMITER: allow };
}

function request(body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Cookie = "neiltzy_session=" + token;
  return new Request("https://preview.example.test/api/auth", {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

test("password reset request stores only a token hash and sends a short-lived one-time link", async () => {
  let storedToken = null;
  let delivered = null;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    delivered = JSON.parse(options.body);
    return new Response(JSON.stringify({ id: "email-test-id" }), { status: 200 });
  };
  const env = {
    ...rateLimiters(),
    RESEND_API_KEY: "test-provider-key",
    AUTH_EMAIL_FROM: "NEILTzy AI <no-reply@example.test>",
    DB: {
      prepare(sql) {
        if (sql.startsWith("SELECT id FROM users WHERE email")) {
          return { bind(value) { assert.equal(value, email); return { async first() { return { id: "user-1" }; } }; } };
        }
        if (sql.startsWith("DELETE FROM password_reset_tokens")) {
          return { bind() { return { async run() { return { success: true }; } }; } };
        }
        if (sql.includes("INSERT INTO password_reset_tokens")) {
          return { bind(id, userId, tokenHash, expiresAt, createdAt) {
            return { async run() {
              storedToken = { id, userId, tokenHash, expiresAt, createdAt };
              return { success: true };
            } };
          } };
        }
        throw new Error("Unexpected query: " + sql);
      }
    }
  };

  try {
    const response = await handleAuth(request({ action: "password_reset_request", email }), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.match(body.message, /Jika alamat email terdaftar/);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.ok(storedToken);
    assert.ok(delivered);
    const rawUrl = delivered.text.split("Buka tautan berikut dalam 30 menit: ")[1].split("\n")[0];
    const resetUrl = new URL(rawUrl);
    const rawToken = resetUrl.searchParams.get("reset_token");
    assert.match(rawToken, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(storedToken.tokenHash, await sha256(rawToken));
    assert.equal(Object.hasOwn(storedToken, "token"), false);
    assert.equal(delivered.to[0], email);
    assert.match(delivered.text, /30 menit/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("password reset request gives the same public response for an unregistered email", async () => {
  let emailSent = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    emailSent = true;
    return new Response("{}", { status: 200 });
  };
  const env = {
    ...rateLimiters(),
    RESEND_API_KEY: "test-provider-key",
    AUTH_EMAIL_FROM: "NEILTzy AI <no-reply@example.test>",
    DB: {
      prepare(sql) {
        assert.match(sql, /SELECT id FROM users/);
        return { bind() { return { async first() { return null; } }; } };
      }
    }
  };
  try {
    const response = await handleAuth(request({ action: "password_reset_request", email: "unknown@example.com" }), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.match(body.message, /Jika alamat email terdaftar/);
    assert.equal(emailSent, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("password reset consumes a token once, changes only the hash, and revokes existing sessions", async () => {
  let passwordUpdate = null;
  let tokenClaimed = false;
  let sessionsRevoked = false;
  let securityEvent = null;
  const env = {
    ...rateLimiters(),
    DB: {
      prepare(sql) {
        if (sql.includes("UPDATE password_reset_tokens")) {
          return { bind(usedAt, tokenHash, now) {
            assert.match(tokenHash, /^[a-f0-9]{64}$/);
            assert.ok(usedAt <= now);
            return { async first() {
              if (tokenClaimed) return null;
              tokenClaimed = true;
              return { user_id: "user-1" };
            } };
          } };
        }
        if (sql.startsWith("UPDATE users SET password_hash")) {
          return { bind(hash, salt, userId) {
            return { async run() {
              passwordUpdate = { hash, salt, userId };
              return { success: true };
            } };
          } };
        }
        if (sql.startsWith("DELETE FROM sessions")) {
          return { bind(userId) {
            return { async run() {
              assert.equal(userId, "user-1");
              sessionsRevoked = true;
              return { success: true };
            } };
          } };
        }
        if (sql.includes("INSERT INTO account_security_events")) {
          return { bind(...values) {
            return { async run() {
              securityEvent = { sql, values };
              return { success: true };
            } };
          } };
        }
        throw new Error("Unexpected query: " + sql);
      }
    }
  };
  const rawToken = "r".repeat(43);
  const response = await handleAuth(request({
    action: "password_reset_complete",
    token: rawToken,
    password: validPassword
  }), env);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.ok(passwordUpdate);
  assert.match(passwordUpdate.hash, /^[a-f0-9]{64}$/);
  assert.match(passwordUpdate.salt, /^[a-f0-9]{32}$/);
  assert.notEqual(passwordUpdate.hash, validPassword);
  assert.equal(passwordUpdate.userId, "user-1");
  assert.equal(sessionsRevoked, true);
  assert.ok(securityEvent);
  assert.match(securityEvent.sql, /password_reset_completed/);
  assert.equal(securityEvent.values[1], "user-1");

  const replay = await handleAuth(request({
    action: "password_reset_complete",
    token: rawToken,
    password: "AnotherSecurePass456!"
  }), env);
  assert.equal(replay.status, 400);
  assert.equal(passwordUpdate.userId, "user-1");
});

test("password reset rejects weak passwords and malformed tokens before querying D1", async () => {
  const env = {
    ...rateLimiters(),
    DB: { prepare() { throw new Error("D1 must not be queried for malformed reset input"); } }
  };
  const response = await handleAuth(request({
    action: "password_reset_complete",
    token: "not-a-token",
    password: "weak"
  }), env);
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.code, "INVALID_RESET_REQUEST");
});

test("developer account directory requires a developer session and never returns password material", async () => {
  const token = "a".repeat(64);
  const tokenHash = await sha256(token);
  const env = {
    ...rateLimiters(),
    DEVELOPER_EMAILS: "developer@example.com",
    DB: {
      prepare(sql) {
        if (sql.includes("LEFT JOIN users u")) {
          return { bind(hash) {
            assert.equal(hash, tokenHash);
            return { async first() {
              return {
                id: "session-1",
                user_id: "developer-1",
                expires_at: "2099-01-01T00:00:00.000Z",
                email: "developer@example.com",
                name: "Developer",
                account_status: "active"
              };
            } };
          } };
        }
        if (sql.includes("FROM users u\n")) {
          return { bind(limit) {
            assert.equal(limit, 50);
            return { async all() {
              return { results: [{
                id: "account-1",
                name: "Account",
                email: "account@example.com",
                created_at: "2026-12-01T00:00:00.000Z",
                account_status: "active",
                last_session_created_at: null,
                identity_providers: "google",
                password_hash: "MUST_NOT_BE_RETURNED",
                password_salt: "MUST_NOT_BE_RETURNED"
              }] };
            } };
          } };
        }
        throw new Error("Unexpected query: " + sql);
      }
    }
  };
  const response = await handleAuth(request({ action: "developer_account_directory" }, token), env);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.accounts.length, 1);
  assert.equal(body.accounts[0].email, "account@example.com");
  assert.equal(JSON.stringify(body).includes("MUST_NOT_BE_RETURNED"), false);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("developer account directory rejects requests without a verified session before querying account data", async () => {
  const env = {
    ...rateLimiters(),
    DB: { prepare() { throw new Error("D1 must not be queried without a verified session"); } }
  };
  const response = await handleAuth(request({ action: "developer_account_directory" }), env);
  assert.equal(response.status, 401);
});
