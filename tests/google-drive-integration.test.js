import assert from "node:assert/strict";
import test from "node:test";
import { handleGoogleDrive } from "../src/api/google-drive.js";

test("Google Drive status requires an authenticated NEILTzy session", async () => {
  const response = await handleGoogleDrive(new Request("https://unit.test/api/integrations/google-drive/status"), { DB: { prepare() { throw new Error("must not query DB without session"); } } });
  assert.equal(response.status, 401);
});

test("Google Drive connect fails closed when provider credentials are missing", async () => {
  const response = await handleGoogleDrive(new Request("https://unit.test/api/integrations/google-drive/connect"), { DB: { prepare() { throw new Error("must not query DB when OAuth is unconfigured"); } } });
  assert.equal(response.status, 401);
});

test("Google Drive API never exposes access or refresh token fields in status response", async () => {
  const token = "a".repeat(64);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  const env = { DB: { prepare(sql) { return { bind(value) { if (sql.includes("FROM sessions")) return { async first() { assert.equal(value, hash); return { id:"s",user_id:"u",expires_at:"2099-01-01T00:00:00.000Z",email:"user@example.com",name:"User",account_status:"active" }; } }; return { async first() { return { status:"connected",provider_email:"drive@example.com",scopes:'["https://www.googleapis.com/auth/drive.file"]',connected_at:"2026-12-23T00:00:00.000Z",access_token_enc:"secret",refresh_token_enc:"secret" }; } }; } }; } } };
  const response = await handleGoogleDrive(new Request("https://unit.test/api/integrations/google-drive/status", { headers: { Cookie: "neiltzy_session=" + token } }), env);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.connected, true);
  assert.equal(JSON.stringify(payload).includes("secret"), false);
  assert.equal(payload.capabilities.listAppAuthorizedFiles, true);
});
