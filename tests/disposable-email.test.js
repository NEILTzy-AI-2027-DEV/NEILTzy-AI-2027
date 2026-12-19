import test from "node:test";
import assert from "node:assert/strict";
import { isDisposableEmail } from "../src/api/auth.js";

test("disposable email domains are rejected while common providers remain allowed", () => {
  assert.equal(isDisposableEmail("person@mailinator.com"), true);
  assert.equal(isDisposableEmail("person@tempmail.com"), true);
  assert.equal(isDisposableEmail("person@gmail.com"), false);
  assert.equal(isDisposableEmail("person@outlook.com"), false);
  assert.equal(isDisposableEmail("person@yahoo.com"), false);
});

test("additional disposable domains can be maintained through Worker configuration", () => {
  assert.equal(isDisposableEmail("person@custom-temp.example", {
    DISPOSABLE_EMAIL_DOMAINS: "custom-temp.example, another-temp.example"
  }), true);
  assert.equal(isDisposableEmail("person@example.com", {
    DISPOSABLE_EMAIL_DOMAINS: "custom-temp.example"
  }), false);
});
