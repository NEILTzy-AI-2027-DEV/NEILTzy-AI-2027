import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleAuth } from "../src/api/auth.js";

function authEnv(onDelete) {
  return {
    ACCOUNT_API_RATE_LIMITER: { async limit() { return { success: true }; } },
    AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    DB: {
      prepare() {
        return {
          bind() {
            return {
              async first() { return null; },
              async run() {
                if (onDelete) await onDelete();
                return { success: true };
              },
            };
          },
        };
      },
    },
  };
}

test("logout clears a missing or malformed cookie without touching D1 or trusting a body token", async () => {
  let d1Touched = false;
  const env = authEnv(async () => {
    d1Touched = true;
  });

  const response = await handleAuth(
    new Request("https://unit.test/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: "neiltzy_session=malformed" },
      body: JSON.stringify({ action: "logout", token: "d".repeat(64) }),
    }),
    env
  );

  assert.equal(response.status, 200);
  assert.equal(d1Touched, false);
  const payload = await response.json();
  assert.equal(payload.success, true);
  assert.match(response.headers.get("set-cookie") || "", /neiltzy_session=[\s\S]*?Max-Age=0/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("landing and dashboard preserve local tokens when server logout is not confirmed", async () => {
  const [app, dashboard] = await Promise.all([
    readFile(new URL("../public/app.js", import.meta.url), "utf8"),
    readFile(new URL("../public/dashboard.js", import.meta.url), "utf8"),
  ]);

  const appIdx = app.indexOf('"/api/auth"');
  const appLogout = appIdx >= 0 ? app.slice(Math.max(0, appIdx - 260), appIdx + 600) : "";

  const dashIdx = dashboard.indexOf('action: "logout"');
  const dashboardLogout =
    dashIdx >= 0 ? dashboard.slice(Math.max(0, dashIdx - 260), dashIdx + 600) : "";

  assert.match(appLogout, /\/api\/auth/);
  assert.match(appLogout, /if\s*\(\s*!response\.ok\s*\|\|\s*!data\.?\.success\s*\)[\s\S]*?throw/);
  assert.match(appLogout, /throw error|catch\s*\(\s*error\s*\)/);
  assert.ok(appLogout.indexOf("if(!response.ok||!data.success)") < appLogout.indexOf("return data"));

  assert.match(dashboardLogout, /\/api\/auth/);
  assert.match(
    dashboardLogout,
    /if\s*\(\s*!response\.ok\s*\|\|\s*!result\?\.success\s*\)[\s\S]*?throw/
  );
  assert.match(dashboardLogout, /catch\s*\(\s*error\s*\)[\s\S]*?Logout belum berhasil/);
  assert.ok(
    dashboardLogout.indexOf("if (!response.ok || !result?.success)") <
      dashboardLogout.indexOf('localStorage.removeItem("neiltzy_token")')
  );
});
