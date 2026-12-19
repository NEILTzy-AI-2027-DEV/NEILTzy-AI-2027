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

test("Google OAuth start redirects directly to Google with state, nonce and PKCE", async () => {
  const env = { GOOGLE_CLIENT_ID:"test-client-id", GOOGLE_CLIENT_SECRET:"test-secret", AUTH_RATE_LIMITER:{async limit(){return {success:true};}} };
  const response = await handleAuth(new Request("https://app.test/api/auth/google"), env);
  assert.equal(response.status,302);
  const location = new URL(response.headers.get("Location"));
  assert.equal(location.origin,"https://accounts.google.com");
  assert.equal(location.pathname,"/o/oauth2/v2/auth");
  assert.equal(location.searchParams.get("client_id"),env.GOOGLE_CLIENT_ID);
  assert.equal(location.searchParams.get("scope"),"openid email profile");
  assert.equal(location.searchParams.get("code_challenge_method"),"S256");
  assert.ok(location.searchParams.get("state"));
  assert.ok(location.searchParams.get("nonce"));
  assert.match(response.headers.get("Set-Cookie"),/HttpOnly/);
  assert.match(response.headers.get("Set-Cookie"),/Secure/);
  assert.match(response.headers.get("Set-Cookie"),/SameSite=Lax/);
});

test("Google OAuth callback rejects mismatched state before token exchange", async () => {
  const env = { GOOGLE_CLIENT_ID:"test-client-id", GOOGLE_CLIENT_SECRET:"test-secret", AUTH_RATE_LIMITER:{async limit(){return {success:true};}} };
  const response = await handleAuth(new Request("https://app.test/api/auth/google/callback?code=abc&state=wrong", {
    headers:{Cookie:"nt_google_oauth=bad-cookie"}
  }),env);
  assert.equal(response.status,302);
  assert.match(response.headers.get("Location"),/google_error=/);
  assert.match(response.headers.get("Set-Cookie"),/Max-Age=0/);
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
