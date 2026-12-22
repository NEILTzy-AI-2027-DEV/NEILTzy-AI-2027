import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const config = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));

test("only the canonical D1 binding is configured", () => {
  assert.equal(config.d1_databases?.length, 1);
  assert.equal(config.d1_databases[0].binding, "DB");
  assert.equal(config.d1_databases[0].database_name, "neiltzy-ai-2027-db");
  assert.equal(config.d1_databases[0].database_id, "6f2b6c4d-202a-42c3-bf8f-50fb8989c7b1");
});

test("public Worker vars contain only public configuration, never server secrets", () => {
  const vars = config.vars || {};
  for (const key of Object.keys(vars)) {
    assert.ok(
      ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"].includes(key),
      `Unexpected Worker plaintext var: ${key}`
    );
    assert.doesNotMatch(key, /SECRET|TOKEN|API_KEY|PRIVATE/i);
  }
  assert.match(String(vars.SUPABASE_PUBLISHABLE_KEY || ""), /^sb_publishable_/);
});

test("database migrations 0001 through 0006 remain present", async () => {
  const migrationDir = new URL("../database/migrations/", import.meta.url);
  const files = await readdir(migrationDir);
  for (let i = 1; i <= 6; i++) {
    const prefix = String(i).padStart(4, "0") + "_";
    assert.ok(files.some(file => file.startsWith(prefix) && file.endsWith(".sql")), `Missing migration ${prefix}`);
  }
});

test("all configured rate limit bindings are valid and have unique namespaces", () => {
  const bindings = config.ratelimits || [];
  const byName = new Map(bindings.map(binding => [binding.name, binding]));

  for (const name of ["AUTH_RATE_LIMITER", "CHAT_RATE_LIMITER", "ACCOUNT_API_RATE_LIMITER"]) {
    assert.ok(byName.has(name), name + " must be configured");
    const binding = byName.get(name);
    assert.match(String(binding.namespace_id), /^[1-9][0-9]*$/);
    assert.ok(Number.isInteger(binding.simple.limit) && binding.simple.limit > 0);
    assert.ok([10, 60].includes(binding.simple.period));
  }

  const ids = bindings.map(binding => binding.namespace_id);
  assert.equal(new Set(ids).size, ids.length);
});

test("rate limit bindings are actually called by their API handlers", async () => {
  const auth = await readFile(new URL("../src/api/auth.js", import.meta.url), "utf8");
  const chat = await readFile(new URL("../src/api/chat.js", import.meta.url), "utf8");
  const index = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

  assert.match(auth, /enforceRateLimit\(env,\s*"AUTH_RATE_LIMITER"/);
  assert.match(auth, /enforceRateLimit\([\s\S]{0,180}"ACCOUNT_API_RATE_LIMITER"/);
  assert.match(chat, /enforceRateLimit\(env,\s*"CHAT_RATE_LIMITER"/);
  assert.match(index, /"ACCOUNT_API_RATE_LIMITER"/);
});

test("Worker observability is enabled in Wrangler configuration", () => {
  assert.equal(config.observability?.enabled, true);
});
