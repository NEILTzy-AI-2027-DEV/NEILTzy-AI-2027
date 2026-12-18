import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const config = JSON.parse(
  await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8")
);

test("all API rate limit bindings are declared with valid Cloudflare settings", () => {
  const bindings = config.ratelimits || [];
  const byName = new Map(bindings.map(binding => [binding.name, binding]));

  for (const name of [
    "AUTH_RATE_LIMITER",
    "CHAT_RATE_LIMITER",
    "ACCOUNT_API_RATE_LIMITER"
  ]) {
    assert.ok(byName.has(name), name + " must be configured");
    const binding = byName.get(name);
    assert.match(binding.namespace_id, /^[1-9][0-9]*$/);
    assert.ok(Number.isInteger(binding.simple.limit) && binding.simple.limit > 0);
    assert.ok([10, 60].includes(binding.simple.period));
  }
});

test("rate limit namespaces are unique to prevent accidental shared counters", () => {
  const ids = (config.ratelimits || []).map(binding => binding.namespace_id);
  assert.equal(new Set(ids).size, ids.length);
});
