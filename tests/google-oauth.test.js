import test from "node:test";
import assert from "node:assert/strict";
import { handleAuth, verifyGoogleIdToken } from "../src/api/auth.js";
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
  const claims = {iss:"https://accounts.google.com",aud:"test-client-id",sub:"google-user-123",email:"verified@example.com",email_verified:true,name:"Verified User",nonce:"expected-nonce",iat:now,exp:now+300};
  const header=jsonPart({alg:"RS256",kid:"test-key",typ:"JWT"}), payload=jsonPart(claims), input=header+"."+payload;
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,encoder.encode(input));
  const token=input+"."+b64url(new Uint8Array(signature));
  t.mock.method(globalThis,"fetch",async()=>Response.json({keys:[jwk]}));
  assert.deepEqual(await verifyGoogleIdToken({GOOGLE_CLIENT_ID:"test-client-id"},token,"expected-nonce"),{id:"google-user-123",email:"verified@example.com",name:"Verified User"});
  assert.equal(await verifyGoogleIdToken({GOOGLE_CLIENT_ID:"wrong-client"},token,"expected-nonce"),null);
  assert.equal(await verifyGoogleIdToken({GOOGLE_CLIENT_ID:"test-client-id"},token,"wrong-nonce"),null);
});
