import test from "node:test";
import assert from "node:assert/strict";
import { getNEILTzyIdentity } from "../src/core/identity-engine.js";
import { buildRequestContext } from "../src/core/context-engine.js";
import { createAutonomousPlan } from "../src/core/planner-engine.js";
import { evaluateTeacherResponse, evaluateTeacherSet } from "../src/core/evaluation-engine.js";
import { createLearningCandidate } from "../src/core/learning-engine.js";

test("NEILTzy identity keeps Core as decision authority and teachers as advisers", () => {
  const identity = getNEILTzyIdentity();
  assert.equal(identity.authority, "NEILTzy Core");
  assert.ok(identity.principles.some((item) => item.includes("Guru Besar AI")));
});

test("context engine rejects empty requests and normalizes valid requests", () => {
  assert.throws(() => buildRequestContext({ message: " " }), /tidak valid/i);
  const context = buildRequestContext({ message: "  Hitung 2 + 2  ", task: { category: "reasoning" } });
  assert.equal(context.message, "Hitung 2 + 2");
  assert.equal(context.task.category, "reasoning");
});

test("planner creates task-specific steps and keeps evaluation mandatory", () => {
  const plan = createAutonomousPlan({ task: { category: "research" }, teacherConsultation: true });
  assert.equal(plan.owner, "NEILTzy Core");
  assert.equal(plan.teacherConsultationRequested, true);
  assert.equal(plan.completionRequiresEvaluation, true);
  assert.ok(plan.steps.some((step) => step.includes("sumber")));
});

test("teacher evaluation reports structural checks without claiming factual verification", () => {
  const result = evaluateTeacherResponse({ provider: "openai", response: "A sufficiently detailed answer for structural evaluation." });
  assert.equal(result.verdict, "candidate_for_review");
  assert.match(result.limitation, /bukan verifikasi/i);
  const set = evaluateTeacherSet([{ provider: "openai", response: "A sufficiently detailed answer for evaluation." }]);
  assert.equal(set.factualVerification, "not_performed");
  assert.equal(set.trainingApproval, false);
});

test("learning candidate never becomes training data automatically", () => {
  const denied = createLearningCandidate({
    provider: "gemini", prompt: "private user question", response: "A detailed answer for review.", consent: false
  });
  assert.equal(denied.prompt, null);
  assert.equal(denied.response, null);
  assert.equal(denied.trainingEligible, false);
  assert.equal(denied.status, "not_eligible");

  const consented = createLearningCandidate({
    provider: "openai", prompt: "public benchmark question", response: "A detailed answer with sufficient substance for structural review and later verification.", consent: true
  });
  assert.equal(consented.trainingEligible, false);
  assert.equal(consented.status, "pending_human_or_verified_review");
});
