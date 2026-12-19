import test from "node:test";
import assert from "node:assert/strict";
import { validateFeedbackInput } from "../src/api/feedback.js";

test("feedback accepts valid email and message", () => {
  const result = validateFeedbackInput({ email: "Person@Example.com", message: "Tolong perbaiki fitur chat." });
  assert.equal(result.ok, true);
  assert.equal(result.email, "person@example.com");
});

test("feedback rejects invalid email", () => {
  const result = validateFeedbackInput({ email: "bukan-email", message: "Ada masukan penting." });
  assert.equal(result.ok, false);
});

test("feedback rejects short and oversized messages", () => {
  assert.equal(validateFeedbackInput({ email: "a@b.co", message: "hi" }).ok, false);
  assert.equal(validateFeedbackInput({ email: "a@b.co", message: "x".repeat(4001) }).ok, false);
});
