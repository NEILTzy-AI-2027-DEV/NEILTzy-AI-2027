import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { handleAuth } from "../src/api/auth.js";

const [auth, app] = await Promise.all([
  readFile(new URL("../src/api/auth.js", import.meta.url), "utf8"),
  readFile(new URL("../public/app.js", import.meta.url), "utf8")
]);

test("Google OAuth callback establishes the shared HttpOnly application session cookie", () => {
  const callback = auth.slice(auth.indexOf('if (url.pathname === "/api/auth/google/callback"'), auth.indexOf('async function handleGithubOAuth'));
  assert.match(callback, /createSession\(env, account\.user\)/);
  assert.match(callback, /oauthRedirect\(url\.origin\)/);
  assert.match(callback, /Set-Cookie", setSessionCookie\(session\.token\)/);
  assert.doesNotMatch(callback, /google_token/);
});

test("GitHub OAuth callback establishes the same shared HttpOnly application session cookie", () => {
  const callback = auth.slice(auth.indexOf('if (url.pathname === "/api/auth/github/callback"'), auth.indexOf("/* ============================================================================\n * Main Auth Action Dispatcher"));
  assert.match(callback, /createSession\(env, account\.user\)/);
  assert.match(callback, /oauthRedirect\(url\.origin\)/);
  assert.match(callback, /Set-Cookie", setSessionCookie\(session\.token\)/);
  assert.doesNotMatch(callback, /github_token/);
});

test("the initial Create Account action opens NEILTzy email registration", () => {
  const start = app.indexOf('document.getElementById("ntCreateAccountOutside")');
  const handler = app.slice(start, start + 350);
  assert.match(handler, /showEmail\("signup"\)/);
  assert.doesNotMatch(handler, /accounts\.google\.com\/signup/);
});

test("landing and dashboard authenticate only through the HttpOnly session cookie", async () => {
  const dashboard = await readFile(new URL("../public/dashboard.js", import.meta.url), "utf8");
  assert.equal(app.includes('Authorization = "Bearer "'), false);
  assert.equal(app.includes("readStoredAuthToken"), false);
  assert.equal(dashboard.includes('localStorage.getItem("neiltzy_token")'), false);
  assert.equal(dashboard.includes('localStorage.getItem("auth_token")'), false);
  assert.match(dashboard, /credentials:\s*["']same-origin["']\s*,\s*body:\s*JSON\.stringify\(\s*\{\s*action:\s*["']session["']\s*\}\s*\)/);
});

test("account administration does not accept a client-supplied legacy token", async () => {
  const response = await (await import("../src/api/auth.js")).handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "admin_set_account_status", token: "e".repeat(64), email: "target@example.com", status: "suspended" })
  }), {
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: { prepare() { throw new Error("Unauthenticated admin requests must not query D1"); } }
  });
  assert.equal(response.status, 401);
});

test("developer account-status action succeeds with the authenticated cookie session", async () => {
  const token = "f".repeat(64);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const writes = [];
  const env = {
    DEVELOPER_EMAILS: "developer@example.com",
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: {
      prepare(sql) {
        if (sql.includes("FROM sessions s") && sql.includes("LEFT JOIN users u")) {
          return { bind(value) { return { async first() {
            assert.equal(value, hash);
            return {
              id: "session-1", user_id: "developer-1", expires_at: "2099-01-01T00:00:00.000Z",
              email: "developer@example.com", name: "Developer", account_status: "active"
            };
          } }; } };
        }
        if (sql.includes("SELECT id FROM users WHERE email")) {
          return { bind(email) { assert.equal(email, "target@example.com"); return { async first() { return { id: "target-1" }; } }; } };
        }
        return { bind(...values) { return { async run() { writes.push({ sql, values }); return { success: true }; } }; } };
      }
    }
  };
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "neiltzy_session=" + token },
    body: JSON.stringify({ action: "admin_set_account_status", email: "target@example.com", status: "suspended", reason: "security review" })
  }), env);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(writes.some(write => write.sql.includes("UPDATE users SET account_status")), true);
  assert.equal(writes.some(write => write.sql.includes("DELETE FROM sessions WHERE user_id")), true);
  assert.equal(writes.some(write => write.sql.includes("INSERT INTO account_security_events")), true);
});

test("Google, GitHub, and Supabase fallback callbacks use separate stable provider namespaces", () => {
  assert.match(auth, /provider:\s*"google",\s*providerSubject:\s*identity\.id/);
  assert.match(auth, /provider:\s*"github",\s*providerSubject:\s*String\(profile\.id\)/);
  assert.match(auth, /provider: "supabase-google", providerSubject: identity\.id/);
});
