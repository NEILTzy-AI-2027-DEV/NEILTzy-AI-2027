import test from "node:test";
import assert from "node:assert/strict";
import {
  isSelfImprovementRequest,
  getSelfImprovementStatus,
  buildSelfImprovementContext,
  evaluateResponse
} from "../src/core/self-improvement.js";

test("self-improvement mode recognizes Indonesian and English requests", () => {
  assert.equal(isSelfImprovementRequest("Bangun otak NEILTzy sendiri"), true);
  assert.equal(isSelfImprovementRequest("enable self-improvement"), true);
  assert.equal(isSelfImprovementRequest("tolong buatkan resep nasi goreng"), false);
});

test("self-improvement status keeps production changes supervised", () => {
  const status = getSelfImprovementStatus();
  assert.equal(status.mode, "supervised");
  assert.equal(status.autonomy.mayInspect, true);
  assert.equal(status.autonomy.mayDraftChanges, true);
  assert.equal(status.autonomy.mayMergeWithoutApproval, false);
  assert.equal(status.autonomy.mayDeployWithoutApproval, false);
  assert.equal(status.autonomy.mayAccessSecrets, false);
});

test("self-improvement context requires measurable tests and rollback plans", () => {
  const context = buildSelfImprovementContext("kembangkan kecerdasan NEILTzy");
  assert.match(context, /acceptance tests/i);
  assert.match(context, /rollback plan/i);
  assert.match(context, /owner approval/i);
});

test("response evaluator accepts substantive text without claiming factual verification", () => {
  const result = evaluateResponse("Berikut langkah yang bisa dilakukan untuk memperbaiki sistem.");
  assert.equal(result.passed, true);
  assert.equal(result.scope, "structural_only");
});

test("response evaluator flags empty output and unresolved placeholders", () => {
  assert.equal(evaluateResponse("").passed, false);
  const result = evaluateResponse("Silakan isi [insert nama] sebelum dikirim.");
  assert.equal(result.checks.noUnresolvedPlaceholder, false);
  assert.ok(result.warnings.includes("unresolved_placeholder"));
});
