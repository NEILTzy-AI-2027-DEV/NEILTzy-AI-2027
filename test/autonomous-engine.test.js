import test from "node:test";
import assert from "node:assert/strict";
import { createAutonomousPlan, buildAutonomousContext, evaluateAutonomousResponse } from "../src/core/autonomous-engine.js";

test("rejects an empty message without scheduling execution", () => {
  const plan = createAutonomousPlan({ message: "  " });
  assert.equal(plan.status, "rejected");
  assert.equal(plan.requiresProvider, false);
  assert.deepEqual(plan.steps, []);
});

test("creates a plan that keeps NEILTzy Core in control", () => {
  const plan = createAutonomousPlan({ message: "Tolong jelaskan strategi", task: { category: "reasoning" } });
  assert.equal(plan.status, "planned");
  assert.equal(plan.steps[0].owner, "neiltzy_core");
  assert.equal(plan.steps.at(-1).id, "quality_check");
  assert.equal(plan.requiresProvider, true);
});

test("adds deterministic math as an internal capability", () => {
  const plan = createAutonomousPlan({ message: "2+2", task: { category: "reasoning" }, mathContext: "2+2=4" });
  assert.ok(plan.internalCapabilitiesUsed.includes("deterministic_math"));
  assert.ok(plan.steps.some(step => step.id === "calculate" && step.owner === "internal_math_engine"));
});

test("adds coding diagnosis when coding intent is present", () => {
  const plan = createAutonomousPlan({ message: "debug worker", task: { category: "coding" }, codingAnalysis: { isCoding: true } });
  assert.ok(plan.steps.some(step => step.id === "diagnose"));
});

test("research plans disclose that live retrieval is not performed", () => {
  const plan = createAutonomousPlan({ message: "riset pasar", task: { category: "research" } });
  assert.ok(plan.steps.some(step => step.id === "research"));
  assert.ok(plan.limitations.some(item => item.includes("Live web retrieval")));
});

test("context and basic response evaluation are explicit about limits", () => {
  const plan = createAutonomousPlan({ message: "hello", task: { category: "conversation" } });
  assert.match(buildAutonomousContext(plan), /NEILTzy Core owns/);
  assert.equal(evaluateAutonomousResponse("Jawaban").status, "passed_basic_checks");
  assert.equal(evaluateAutonomousResponse("").status, "needs_review");
  assert.match(evaluateAutonomousResponse("Jawaban").scope, /factual correctness is not established/);
});
