import test from "node:test";
import assert from "node:assert/strict";
import { enforceRateLimit } from "../src/middleware/rate-limit.js";

test("rate limit fails closed when the binding is missing", async () => {
  const response = await enforceRateLimit({}, "CHAT_RATE_LIMITER", "user:1");
  assert.equal(response.status, 503);
});

test("rate limit allows requests while the binding accepts them", async () => {
  const env = {
    CHAT_RATE_LIMITER: {
      async limit(input) {
        assert.deepEqual(input, { key: "user:1" });
        return { success: true };
      }
    }
  };
  assert.equal(await enforceRateLimit(env, "CHAT_RATE_LIMITER", "user:1"), null);
});

test("rate limit returns 429 when the binding rejects a request", async () => {
  const env = {
    CHAT_RATE_LIMITER: {
      async limit() { return { success: false }; }
    }
  };
  const response = await enforceRateLimit(env, "CHAT_RATE_LIMITER", "user:1");
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
});

test("rate limit fails closed when the binding throws", async () => {
  const env = {
    CHAT_RATE_LIMITER: {
      async limit() { throw new Error("binding failure"); }
    }
  };
  const response = await enforceRateLimit(env, "CHAT_RATE_LIMITER", "user:1");
  assert.equal(response.status, 503);
});
