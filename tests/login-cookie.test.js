import test from "node:test";
import assert from "node:assert/strict";
import { handleAuth } from "../src/api/auth.js";

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(bits), value => value.toString(16).padStart(2, "0")).join("");
}

function rateLimiters() {
  return {
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } }
  };
}

function sessionCookie(response) {
  const cookie = response.headers.get("Set-Cookie") || "";
  assert.match(cookie, /^neiltzy_session=[a-f0-9]{64}; HttpOnly; Secure; SameSite=Lax; Path=\//i);
  assert.match(cookie, /Max-Age=604800/i);
  return cookie.match(/^neiltzy_session=([a-f0-9]{64})/i)[1];
}

test("email login sets the HttpOnly cookie from the newly created session token", async () => {
  const password = "ValidPassword123!";
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt, value => value.toString(16).padStart(2, "0")).join("");
  const hash = await passwordHash(password, salt);
  let insertedSession = null;
  const env = {
    ...rateLimiters(),
    DB: {
      prepare(sql) {
        if (/SELECT id, name, email, password_hash, password_salt, account_status FROM users/.test(sql)) {
          return { bind(email) { assert.equal(email, "test@example.com"); return { async first() {
            return { id: "user-1", name: "Test User", email, password_hash: hash, password_salt: saltHex, account_status: "active" };
          } }; } };
        }
        if (/INSERT INTO sessions/.test(sql)) {
          return { bind(id, userId, tokenHash, expiresAt, createdAt) { insertedSession = { id, userId, tokenHash, expiresAt, createdAt }; return { async run() { return { success: true }; } }; } };
        }
        throw new Error("Unexpected SQL: " + sql);
      }
    }
  };

  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "login", email: "test@example.com", password })
  }), env);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.user.email, "test@example.com");
  const token = sessionCookie(response);
  assert.ok(insertedSession);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const expectedHash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  assert.equal(insertedSession.tokenHash, expectedHash);
});

test("email registration sets the HttpOnly cookie from the newly created session token", async () => {
  const password = "ValidPassword123!";
  let insertedSession = null;
  const env = {
    ...rateLimiters(),
    DB: {
      prepare(sql) {
        if (/SELECT id FROM users WHERE email/.test(sql)) {
          return { bind() { return { async first() { return null; } }; } };
        }
        if (/UPDATE captcha_challenges SET consumed_at/.test(sql)) {
          return { bind() { return { async run() { return { meta: { changes: 1 } }; } }; } };
        }
        if (/INSERT INTO users/.test(sql)) {
          return { bind() { return { async run() { return { success: true }; } }; } };
        }
        if (/SELECT user_id, card_serial, verification_fingerprint, issued_at, status FROM account_identity_cards/.test(sql)) {
          return { bind(userId) { return { async first() { return { user_id: userId, card_serial: "NTZ-TEST-CARD", verification_fingerprint: "f".repeat(64), issued_at: "2026-12-26T00:00:00.000Z", status: "active" }; } }; } };
        }
        if (/INSERT OR IGNORE INTO account_identity_cards/.test(sql)) {
          return { bind() { return { async run() { return { success: true }; } }; } };
        }
        if (/INSERT INTO sessions/.test(sql)) {
          return { bind(id, userId, tokenHash, expiresAt, createdAt) { insertedSession = { id, userId, tokenHash, expiresAt, createdAt }; return { async run() { return { success: true }; } }; } };
        }
        throw new Error("Unexpected SQL: " + sql);
      }
    }
  };

  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "register",
      name: "Test User",
      email: "new@example.com",
      password,
      captchaPassToken: "a".repeat(64)
    })
  }), env);
  const payload = await response.json();

  assert.equal(response.status, 201);
  assert.equal(payload.success, true);
  assert.equal(payload.user.email, "new@example.com");
  const token = sessionCookie(response);
  assert.ok(insertedSession);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const expectedHash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  assert.equal(insertedSession.tokenHash, expectedHash);
});


test("email registration persists an isolated user record that the same email can later authenticate against", async () => {
  const users = new Map();
  const sessions = new Map();
  const cards = new Map();
  let captchaConsumed = false;

  const env = {
    ...rateLimiters(),
    DB: {
      prepare(sql) {
        const query = sql.replace(/\s+/g, " ").trim();
        return {
          bind(...values) {
            return {
              async first() {
                if (query.startsWith("SELECT id FROM users WHERE email")) {
                  return users.get(values[0]) ? { id: users.get(values[0]).id } : null;
                }
                if (query.startsWith("SELECT id, name, email, password_hash, password_salt, account_status FROM users")) {
                  return users.get(values[0]) || null;
                }
                if (query.startsWith("SELECT user_id, card_serial, verification_fingerprint, issued_at, status FROM account_identity_cards")) {
                  return cards.get(values[0]) || null;
                }
                throw new Error("Unexpected first() SQL: " + query);
              },
              async run() {
                if (query.startsWith("UPDATE captcha_challenges SET consumed_at")) {
                  captchaConsumed = true;
                  return { meta: { changes: 1 } };
                }
                if (query.startsWith("INSERT INTO users")) {
                  const [id, name, email, password_hash, password_salt, created_at] = values;
                  assert.equal(users.has(email), false);
                  users.set(email, {
                    id, name, email, password_hash, password_salt, created_at,
                    account_status: "active"
                  });
                  return { success: true };
                }
                if (query.startsWith("INSERT OR IGNORE INTO account_identity_cards")) {
                  const [user_id, card_serial, verification_fingerprint, issued_at, status] = values;
                  if (!cards.has(user_id)) cards.set(user_id, { user_id, card_serial, verification_fingerprint, issued_at, status });
                  return { success: true };
                }
                if (query.startsWith("INSERT INTO sessions")) {
                  const [id, user_id, token_hash, expires_at, created_at] = values;
                  assert.ok(users.has([...users.keys()].find(email => users.get(email).id === user_id)));
                  sessions.set(token_hash, { id, user_id, token_hash, expires_at, created_at });
                  return { success: true };
                }
                throw new Error("Unexpected run() SQL: " + query);
              }
            };
          }
        };
      }
    }
  };

  const password = "ValidPassword123!";
  const registerResponse = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "register",
      name: "Persisted User",
      email: "  Persisted@Example.com ",
      password,
      captchaPassToken: "a".repeat(64)
    })
  }), env);
  const registered = await registerResponse.json();

  assert.equal(registerResponse.status, 201);
  assert.equal(registered.success, true);
  assert.equal(captchaConsumed, true);
  assert.equal(users.size, 1);
  const stored = users.get("persisted@example.com");
  assert.ok(stored);
  assert.equal(stored.name, "Persisted User");
  assert.notEqual(stored.password_hash, password);
  assert.notEqual(stored.password_salt, password);
  assert.equal(sessions.size, 1);
  assert.equal([...sessions.values()][0].user_id, stored.id);
  sessionCookie(registerResponse);

  const loginResponse = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "login",
      email: "PERSISTED@example.com",
      password
    })
  }), env);
  const loggedIn = await loginResponse.json();

  assert.equal(loginResponse.status, 200);
  assert.equal(loggedIn.success, true);
  assert.equal(loggedIn.user.id, stored.id);
  assert.equal(loggedIn.user.email, "persisted@example.com");
  assert.equal(users.size, 1);
  assert.equal(sessions.size, 2);
  assert.ok([...sessions.values()].every(session => session.user_id === stored.id));
  sessionCookie(loginResponse);
});
