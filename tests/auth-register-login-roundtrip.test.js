import test from "node:test";
import assert from "node:assert/strict";
import { handleAuth } from "../src/api/auth.js";

function createAuthDatabase() {
  const users = new Map();
  const sessions = new Map();
  const cards = new Map();
  const state = { failCardWrites: false };

  return {
    users,
    sessions,
    cards,
    state,
    prepare(sql) {
      const statement = sql.replace(/\s+/g, " ").trim();

      if (statement.startsWith("SELECT user_id, card_serial, verification_fingerprint, issued_at, status FROM account_identity_cards")) {
        return {
          bind(userId) {
            return {
              async first() {
                return cards.get(userId) || null;
              }
            };
          }
        };
      }

      if (statement.startsWith("SELECT id FROM users WHERE email = ?")) {
        return {
          bind(email) {
            return {
              async first() {
                const user = users.get(email);
                return user ? { id: user.id } : null;
              }
            };
          }
        };
      }

      if (statement.includes("UPDATE captcha_challenges SET consumed_at = ?")) {
        return {
          bind() {
            return {
              async run() {
                return { success: true, meta: { changes: 1 } };
              }
            };
          }
        };
      }

      if (statement.startsWith("INSERT INTO users")) {
        return {
          bind(id, name, email, passwordHash, passwordSalt, createdAt) {
            return {
              async run() {
                if (users.has(email)) {
                  throw new Error("UNIQUE constraint failed: users.email");
                }
                users.set(email, {
                  id,
                  name,
                  email,
                  password_hash: passwordHash,
                  password_salt: passwordSalt,
                  created_at: createdAt,
                  account_status: "active"
                });
                return { success: true, meta: { changes: 1 } };
              }
            };
          }
        };
      }

      if (statement.startsWith("SELECT id, name, email, password_hash, password_salt, account_status FROM users WHERE email = ?")) {
        return {
          bind(email) {
            return {
              async first() {
                return users.get(email) || null;
              }
            };
          }
        };
      }

      if (statement.startsWith("INSERT OR IGNORE INTO account_identity_cards")) {
        return {
          bind(userId, serial, fingerprint, issuedAt, status) {
            return {
              async run() {
                if (state.failCardWrites) throw new Error("simulated account card storage failure");
                if (!cards.has(userId)) cards.set(userId, {
                  user_id: userId,
                  card_serial: serial,
                  verification_fingerprint: fingerprint,
                  issued_at: issuedAt,
                  status
                });
                return { success: true, meta: { changes: 1 } };
              }
            };
          }
        };
      }

      if (statement.startsWith("INSERT INTO sessions")) {
        return {
          bind(id, userId, tokenHash, expiresAt, createdAt) {
            return {
              async run() {
                sessions.set(tokenHash, { id, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, created_at: createdAt });
                return { success: true, meta: { changes: 1 } };
              }
            };
          }
        };
      }

      throw new Error("Unexpected D1 query: " + statement);
    }
  };
}

function authEnvironment(DB) {
  const allow = { async limit() { return { success: true }; } };
  return {
    DB,
    ACCOUNT_API_RATE_LIMITER: allow,
    AUTH_RATE_LIMITER: allow
  };
}

async function sendAuth(env, body) {
  return handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }), env);
}

test("Create Account data is the same record used by Sign in with Email", async () => {
  const DB = createAuthDatabase();
  const env = authEnvironment(DB);
  const email = "  Test.User@Example.com  ";
  const password = "ValidPassword123!";

  const registration = await sendAuth(env, {
    action: "register",
    name: "Test User",
    email,
    password,
    captchaPassToken: "a".repeat(64)
  });
  const registrationBody = await registration.json();

  assert.equal(registration.status, 201);
  assert.equal(registrationBody.success, true);
  assert.equal(registrationBody.user.email, "test.user@example.com");
  assert.equal(DB.users.size, 1);

  const storedUser = DB.users.get("test.user@example.com");
  assert.ok(storedUser);
  assert.equal(storedUser.name, "Test User");
  assert.match(storedUser.password_hash, /^[a-f0-9]{64}$/);
  assert.match(storedUser.password_salt, /^[a-f0-9]{32}$/);
  assert.notEqual(storedUser.password_hash, password);
  assert.equal(storedUser.password_hash.length, 64);

  const signIn = await sendAuth(env, {
    action: "login",
    email: "TEST.USER@example.com",
    password
  });
  const signInBody = await signIn.json();

  assert.equal(signIn.status, 200);
  assert.equal(signInBody.success, true);
  assert.equal(signInBody.user.id, registrationBody.user.id);
  assert.equal(signInBody.user.email, registrationBody.user.email);
  assert.equal(DB.users.size, 1);
  assert.equal(DB.cards.size, 1, "registration should issue one persistent card for the account");
  assert.equal(DB.sessions.size, 2, "registration and sign in should create sessions for the same user");
  assert.ok([...DB.sessions.values()].every(session => session.user_id === storedUser.id));
  assert.match(signIn.headers.get("Set-Cookie") || "", /^neiltzy_session=[a-f0-9]{64}; HttpOnly; Secure; SameSite=Lax;/i);
});


test("card issuance failure does not invalidate a created account or require re-registration", async () => {
  const DB = createAuthDatabase();
  DB.state.failCardWrites = true;
  const env = authEnvironment(DB);
  const email = "recoverable@example.com";
  const password = "ValidPassword123!";

  const registration = await sendAuth(env, {
    action: "register",
    name: "Recoverable User",
    email,
    password,
    captchaPassToken: "f".repeat(64)
  });
  const registrationBody = await registration.json();

  assert.equal(registration.status, 201);
  assert.equal(registrationBody.success, true);
  assert.equal(DB.users.size, 1);
  assert.equal(DB.sessions.size, 1);
  assert.equal(DB.cards.size, 0);
  const originalUserId = DB.users.get(email).id;
  assert.equal(registrationBody.user.id, originalUserId);

  DB.state.failCardWrites = false;
  const signIn = await sendAuth(env, { action: "login", email, password });
  const signInBody = await signIn.json();

  assert.equal(signIn.status, 200);
  assert.equal(signInBody.success, true);
  assert.equal(signInBody.user.id, originalUserId);
  assert.equal(DB.users.size, 1, "recovery must reuse the existing account");
  assert.equal(DB.sessions.size, 2);
});

test("Sign in rejects a wrong password and does not create another account or session", async () => {
  const DB = createAuthDatabase();
  const env = authEnvironment(DB);
  const registration = await sendAuth(env, {
    action: "register",
    name: "Test User",
    email: "test@example.com",
    password: "ValidPassword123!",
    captchaPassToken: "b".repeat(64)
  });
  assert.equal(registration.status, 201);
  const sessionCountBefore = DB.sessions.size;

  const wrongPassword = await sendAuth(env, {
    action: "login",
    email: "test@example.com",
    password: "WrongPassword123!"
  });
  const body = await wrongPassword.json();

  assert.equal(wrongPassword.status, 401);
  assert.equal(body.success, false);
  assert.equal(body.error, "Email atau kata sandi salah.");
  assert.equal(DB.users.size, 1);
  assert.equal(DB.sessions.size, sessionCountBefore);
});

test("Sign in rejects an email that does not identify the registered account", async () => {
  const DB = createAuthDatabase();
  const env = authEnvironment(DB);
  await sendAuth(env, {
    action: "register",
    name: "Test User",
    email: "test@example.com",
    password: "ValidPassword123!",
    captchaPassToken: "c".repeat(64)
  });

  const response = await sendAuth(env, {
    action: "login",
    email: "another@example.com",
    password: "ValidPassword123!"
  });

  assert.equal(response.status, 401);
  assert.equal(DB.users.size, 1);
  assert.equal(DB.sessions.size, 1);
});

test("Create Account prevents a second account for the same normalized email", async () => {
  const DB = createAuthDatabase();
  const env = authEnvironment(DB);
  const first = await sendAuth(env, {
    action: "register",
    name: "First User",
    email: "test@example.com",
    password: "ValidPassword123!",
    captchaPassToken: "d".repeat(64)
  });
  assert.equal(first.status, 201);
  const originalUser = DB.users.get("test@example.com");

  const duplicate = await sendAuth(env, {
    action: "register",
    name: "Duplicate User",
    email: "  TEST@EXAMPLE.COM ",
    password: "AnotherPassword456!",
    captchaPassToken: "e".repeat(64)
  });
  const body = await duplicate.json();

  assert.equal(duplicate.status, 409);
  assert.equal(body.code, "EMAIL_ALREADY_REGISTERED");
  assert.equal(DB.users.size, 1);
  assert.equal(DB.users.get("test@example.com").id, originalUser.id);
  assert.equal(DB.users.get("test@example.com").password_hash, originalUser.password_hash);
  assert.equal(DB.sessions.size, 1);
});
