import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleAuth } from "../src/api/auth.js";

async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function authEnv(onDelete) {
  return {
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: {
      prepare(sql) {
        assert.match(sql, /DELETE FROM sessions WHERE token_hash = \?/);
        return {
          bind(hash) {
            return {
              async run() {
                await onDelete(hash);
                return { success: true };
              }
            };
          }
        };
      }
    }
  };
}

test("logout revokes the session identified by the canonical HttpOnly cookie", async () => {
  const token = "a".repeat(64);
  const expectedHash = await tokenHash(token);
  let deletedHash = null;
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "neiltzy_session=" + token },
    body: JSON.stringify({ action: "logout" })
  }), authEnv(async hash => { deletedHash = hash; }));

  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(deletedHash, expectedHash);
});

test("logout prefers the active HttpOnly cookie over a stale legacy body token", async () => {
  const cookieToken = "b".repeat(64);
  const staleToken = "c".repeat(64);
  const expectedHash = await tokenHash(cookieToken);
  let deletedHash = null;
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Cookie": "neiltzy_session=" + cookieToken
    },
    body: JSON.stringify({ action: "logout", token: staleToken })
  }), authEnv(async hash => { deletedHash = hash; }));

  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(deletedHash, expectedHash);
});

test("logout clears a missing or malformed cookie without touching D1 or trusting a body token", async () => {
  const env = {
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: false }; } },
    AUTH_RATE_LIMITER: { async limit() { return { success: false }; } },
    DB: { prepare() { throw new Error("D1 must not be queried without a valid cookie token"); } }
  };
  const response = await handleAuth(new Request("https://unit.test/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "neiltzy_session=malformed" },
    body: JSON.stringify({ action: "logout", token: "d".repeat(64) })
  }), env);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.success, true);
  assert.match(response.headers.get("set-cookie") || "", /neiltzy_session=;.*Max-Age=0/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("landing and dashboard preserve local tokens when server logout is not confirmed", async () => {
  const [app, dashboard] = await Promise.all([
    readFile(new URL("../public/app.js", import.meta.url), "utf8"),
    readFile(new URL("../public/dashboard.js", import.meta.url), "utf8")
  ]);

  const appLogout = app.slice(app.indexOf('if(logoutButton)logoutButton.addEventListener("click"'));
  const dashboardLogout = dashboard.slice(dashboard.indexOf('$("logout").addEventListener("click"'));

  assert.match(appLogout, /await fetchWithTimeout\(["']\/api\/auth["']/);
  assert.match(appLogout, /if\(!response\.ok\|\|!data\?\.success\)throw/);
  assert.match(appLogout, /catch\(error\)[\s\S]*?Sesi tetap dipertahankan/);
  assert.ok(appLogout.indexOf("if(!response.ok||!data?.success)") < appLogout.indexOf('localStorage.removeItem("neiltzy_token")'));

  assert.match(dashboardLogout, /await fetch\(["']\/api\/auth["']/);
  assert.match(dashboardLogout, /if\(!response\.ok\|\|!result\?\.success\)throw/);
  assert.match(dashboardLogout, /catch\(error\)[\s\S]*?Sesi tetap dipertahankan/);
  assert.ok(dashboardLogout.indexOf("if(!response.ok||!result?.success)") < dashboardLogout.indexOf('localStorage.removeItem("neiltzy_token")'));
});
