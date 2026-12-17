import test from "node:test";
import assert from "node:assert/strict";
import { createImprovementProposal } from "../src/core/improvement-cycle.js";

test("improvement proposal requires weakness, benefit, safe change, tests, and rollback", () => {
  const result = createImprovementProposal({});
  assert.equal(result.valid, false);
  assert.deepEqual(result.missing.sort(), ["acceptanceTests", "expectedBenefit", "observedWeakness", "rollbackPlan", "smallestSafeChange"].sort());
});

test("valid proposal is normalized and requires owner approval", () => {
  const result = createImprovementProposal({
    observedWeakness: "  No version history ",
    expectedBenefit: "Recover prior state",
    smallestSafeChange: "Add D1 snapshots",
    acceptanceTests: ["  versions persist  ", "", "owner isolation"],
    rollbackPlan: "Restore prior approved version"
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.proposal.acceptanceTests, ["versions persist", "owner isolation"]);
  assert.equal(result.proposal.requiresOwnerApproval, true);
});
