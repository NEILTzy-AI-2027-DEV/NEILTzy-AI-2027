import test from "node:test";
import assert from "node:assert/strict";
import { createCaptchaChallenge, verifyCaptchaChallenge, consumeCaptchaPass } from "../src/api/captcha.js";

function fakeDb(changes = 1) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return { bind(...values) { return { async run() { calls.push({ sql, values }); return { meta: { changes } }; } }; } };
    }
  };
}

test("internal CAPTCHA creates an email-bound short-lived challenge", async () => {
  const DB = fakeDb();
  const challenge = await createCaptchaChallenge({ DB }, "Test@Example.com");
  assert.match(challenge.challengeId, /^[a-f0-9]{48}$/);
  assert.match(challenge.question, /^Berapakah hasil \\d+ \\+ \\d+\\?$/);
  assert.equal(DB.calls.length, 1);
  assert.match(DB.calls[0].sql, /INSERT INTO captcha_challenges/);
  assert.equal(await createCaptchaChallenge({ DB }, "not-an-email"), null);
});

test("internal CAPTCHA issues a pass only after server verification", async () => {
  const DB = fakeDb(1);
  const challengeId = "a".repeat(48);
  const result = await verifyCaptchaChallenge({ DB }, challengeId, "12", "test@example.com");
  assert.match(result.passToken, /^[a-f0-9]{64}$/);
  assert.match(DB.calls[0].sql, /SET pass_hash = \\?, verified_at = \\?/);
});

test("internal CAPTCHA pass is single-use and bound to the same email", async () => {
  const DB = fakeDb(1);
  const token = "b".repeat(64);
  assert.equal(await consumeCaptchaPass({ DB }, token, "test@example.com"), true);
  assert.match(DB.calls[0].sql, /consumed_at IS NULL/);
  const reused = fakeDb(0);
  assert.equal(await consumeCaptchaPass({ DB: reused }, token, "test@example.com"), false);
});

test("internal CAPTCHA rejects malformed and missing pass tokens", async () => {
  assert.equal(await consumeCaptchaPass({ DB: fakeDb() }, "bad", "test@example.com"), false);
  assert.equal(await verifyCaptchaChallenge({ DB: fakeDb() }, "bad-id", "1", "test@example.com"), null);
});