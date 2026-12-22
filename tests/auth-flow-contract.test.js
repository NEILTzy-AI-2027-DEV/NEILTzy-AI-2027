import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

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
  assert.equal(dashboard.includes('credentials:"same-origin",body:JSON.stringify({action:"session"})'), true);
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
