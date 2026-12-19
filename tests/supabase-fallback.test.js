import test from "node:test";
import assert from "node:assert/strict";
import { verifySupabaseAccessToken } from "../src/api/auth.js";

test("Supabase fallback verifies a confirmed Google identity", async () => {
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{
    assert.equal(url,"https://example.supabase.co/auth/v1/user");
    assert.equal(options.headers.apikey,"sb_publishable_test");
    assert.equal(options.headers.Authorization,"Bearer valid-access-token-value");
    return Response.json({id:"supabase-user-1",email:"person@example.com",email_confirmed_at:"2026-12-19T00:00:00.000Z",
      app_metadata:{provider:"google"},identities:[{provider:"google"}],user_metadata:{full_name:"Test Person"}});
  };
  try {
    assert.deepEqual(await verifySupabaseAccessToken({SUPABASE_URL:"https://example.supabase.co/",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"},
      "valid-access-token-value"),{id:"supabase-user-1",email:"person@example.com",name:"Test Person"});
  } finally {globalThis.fetch=originalFetch;}
});

test("Supabase fallback rejects missing config, unconfirmed email and non-Google identity", async () => {
  assert.equal(await verifySupabaseAccessToken({},"valid-access-token-value"),null);
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({id:"u",email:"person@example.com",user_metadata:{}});
  try { assert.equal(await verifySupabaseAccessToken({SUPABASE_URL:"https://example.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"},"valid-access-token-value"),null); }
  finally {globalThis.fetch=originalFetch;}
  globalThis.fetch=async()=>Response.json({id:"u",email:"person@example.com",email_confirmed_at:"2026-12-19T00:00:00.000Z",
    app_metadata:{provider:"email"},identities:[{provider:"email"}],user_metadata:{}});
  try { assert.equal(await verifySupabaseAccessToken({SUPABASE_URL:"https://example.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"},"valid-access-token-value"),null); }
  finally {globalThis.fetch=originalFetch;}
});
