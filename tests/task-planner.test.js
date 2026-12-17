import test from "node:test";
import assert from "node:assert/strict";
import { createTaskPlan, buildTaskPlanningContext } from "../src/core/task-planner.js";

test("creates ordered plans for coding tasks and gates risky operations", () => {
  const plan = createTaskPlan("Tolong debug API JavaScript ini");
  assert.equal(plan.valid, true);
  assert.equal(plan.category, "coding");
  assert.deepEqual(plan.steps.map((step) => step.order), [1,2,3,4,5]);
  assert.equal(plan.requiresApproval, true);
  assert.equal(plan.safety.mayExecuteCode, false);
  assert.equal(plan.safety.mayWriteRepository, false);
});

test("flags high-impact actions for explicit approval", () => {
  const plan = createTaskPlan("Deploy perubahan ke production");
  assert.equal(plan.requiresApproval, true);
  assert.match(plan.approvalReason, /high-impact/);
  assert.equal(plan.safety.mayDeploy, false);
});

test("research plan includes source verification", () => {
  const plan = createTaskPlan("Lakukan research dan analisis topik ini");
  assert.equal(plan.category, "research");
  assert.ok(plan.steps.some((step) => step.id === "cross-check"));
});

test("rejects empty tasks and builds honest plan-only context", () => {
  assert.equal(createTaskPlan(" ").valid, false);
  const context = buildTaskPlanningContext("Buatkan strategi");
  assert.match(context, /plan-only/);
  assert.match(context, /Do not claim a step was executed/);
});
