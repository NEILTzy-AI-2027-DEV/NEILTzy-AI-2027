import test from "node:test";
import assert from "node:assert/strict";
import { findOrCreateOAuthUser, handleAuth, verifyGoogleIdToken } from "../src/api/auth.js";
const encoder = new TextEncoder();
function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function jsonPart(value) { return b64url(encoder.encode(JSON.stringify(value))); }

test("Cloudflare Worker Google OAuth start redirects to Google with configured callback", async () => {
  const env = {
    GOOGLE_CLIENT_ID:"test-client-id.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET:"test-secret",
    GOOGLE_REDIRECT_URI:"https://old-project.example.com/legacy/callback",
    AUTH_RATE_LIMITER:{ limit: async () => ({ success:true }) }
  };
  const start = await handleAuth(new Request("https://app.test/api/auth/google"), env);
  assert.equal(start.status,302);
  const location = new URL(start.headers.get("Location"));
  assert.equal(location.origin,"https://accounts.google.com");
  assert.equal(location.searchParams.get("client_id"),env.GOOGLE_CLIENT_ID);
  assert.equal(location.searchParams.get("redirect_uri"),"https://app.test/api/auth/google/callback");
  assert.equal(location.searchParams.get("prompt"),"select_account");
  assert.match(start.headers.get("Set-Cookie"),/nt_google_oauth=/);
});

test("Google ID token verification checks RS256 signature, audience, nonce and verified email", async t => {
  const pair = await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const jwk = await crypto.subtle.exportKey("jwk",pair.publicKey);
  Object.assign(jwk,{kid:"test-key",use:"sig",alg:"RS256"});
  const now = Math.floor(Date.now()/1000);
  const claims = {iss:"https://accounts.google.com",aud:"test-client-id",sub:"google-user-123",email:"verified@example.com",email_verified:true,name:"Verified User",picture:"https://lh3.googleusercontent.com/avatar",nonce:"expected-nonce",iat:now,exp:now+300};
  const header=jsonPart({alg:"RS256",kid:"test-key",typ:"JWT"}), payload=jsonPart(claims), input=header+"."+payload;
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,encoder.encode(input));
  const token=input+"."+b64url(new Uint8Array(signature));
  t.mock.method(globalThis,"fetch",async()=>Response.json({keys:[jwk]}));
  assert.deepEqual(await verifyGoogleIdToken({GOOGLE_CLIENT_ID:"test-client-id"},token,"expected-nonce"),{id:"google-user-123",email:"verified@example.com",name:"Verified User",picture:"https://lh3.googleusercontent.com/avatar"});
  assert.equal(await verifyGoogleIdToken({GOOGLE_CLIENT_ID:"wrong-client"},token,"expected-nonce"),null);
  assert.equal(await verifyGoogleIdToken({GOOGLE_CLIENT_ID:"test-client-id"},token,"wrong-nonce"),null);
});

test("OAuth callback helper binds verified provider subject to the email account", async () => {
  const identityRows = new Map();
  const profileRows = new Map();
  const existingUser = { id: "user-verified", name: "Existing User", email: "verified@example.com", account_status: "active" };
  const env = { DB: { prepare(sql) {
    return { bind(...values) {
      return {
        async first() {
          if (sql.includes("FROM user_identities i")) {
            const row = identityRows.get(values[0] + ":" + values[1]);
            return row ? existingUser : null;
          }
          if (sql.includes("FROM users WHERE email")) return existingUser;
          if (sql.includes("SELECT user_id FROM user_identities")) {
            return identityRows.get(values[0] + ":" + values[1]) || null;
          }
          return null;
        },
        async run() {
          if (sql.includes("INSERT OR IGNORE INTO user_identities")) {
            const key = values[0] + ":" + values[1];
            if (!identityRows.has(key)) identityRows.set(key, { user_id: values[2] });
          } else if (sql.includes("UPDATE user_identities")) {
            const key = values[1] + ":" + values[2];
            const row = identityRows.get(key);
            if (row) row.provider_email = values[0];
          } else if (sql.includes("INSERT INTO user_identity_profiles")) {
            const key = values[0] + ":" + values[1];
            const previous = profileRows.get(key) || {};
            profileRows.set(key, {
              user_id: values[2],
              provider_username: values[3] || previous.provider_username || null,
              provider_display_name: values[4] || previous.provider_display_name || null,
              provider_avatar_url: values[5] || previous.provider_avatar_url || null,
              email_verified: Math.max(previous.email_verified || 0, values[6] || 0),
              email_verified_at: previous.email_verified_at || values[7] || null
            });
          }
          return { success: true };
        }
      };
    }};
  }}};
  const first = await findOrCreateOAuthUser(env, {
    email: "VERIFIED@example.com", name: "Provider Name", provider: "google", providerSubject: "google-subject-1",
    providerDisplayName: "Provider Name", providerAvatarUrl: "https://lh3.googleusercontent.com/avatar", emailVerified: true
  });
  assert.equal(first.user.id, "user-verified");
  assert.equal(identityRows.get("google:google-subject-1").user_id, "user-verified");
  assert.equal(profileRows.get("google:google-subject-1").user_id, "user-verified");
  assert.equal(profileRows.get("google:google-subject-1").provider_display_name, "Provider Name");
  assert.equal(profileRows.get("google:google-subject-1").provider_avatar_url, "https://lh3.googleusercontent.com/avatar");
  assert.equal(profileRows.get("google:google-subject-1").email_verified, 1);
  const second = await findOrCreateOAuthUser(env, {
    email: "verified@example.com", name: "Provider Name", provider: "google", providerSubject: "google-subject-1",
    providerDisplayName: "Provider Name", providerAvatarUrl: "https://lh3.googleusercontent.com/avatar", emailVerified: true
  });
  assert.equal(second.user.id, "user-verified");
  assert.equal(identityRows.size, 1);
});

test("OAuth identity helper rejects unsupported or missing provider subjects", async () => {
  await assert.rejects(
    findOrCreateOAuthUser({ DB: {} }, { email: "verified@example.com", name: "User", provider: "google", providerSubject: "" }),
    /identity is incomplete/
  );
});
