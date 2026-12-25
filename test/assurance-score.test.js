import test from "node:test";
import assert from "node:assert/strict";
import { calculateAssuranceGrade } from "../src/platform/assurance-score.js";

const ids = ["identity_access","authorization","secrets_crypto","network_security","data_privacy","audit_evidence","supply_chain","incident_recovery","model_governance","rights_partnerships","independent_assessment"];
const now = Date.parse("2026-12-25T12:00:00Z");
const controls = ids.map(id => ({ id, status: "independently_verified", evidenceRef: "evidence:" + id, lastVerifiedAt: "2026-12-20T00:00:00Z" }));

test("internal S grade requires fresh independent critical controls and independent assessment", () => {
  const result = calculateAssuranceGrade({
    controls,
    now,
    independentAssessment: { completed: true, assessor: "External Auditor", systemOwner: "NEILTzy", scope: "Worker and API controls" }
  });
  assert.equal(result.grade, "S");
  assert.equal(result.externalCertification, false);
  assert.equal(result.maxScore, 100);
});

test("missing evidence and critical control gaps block A/S", () => {
  const result = calculateAssuranceGrade({ controls: controls.filter(item => item.id !== "audit_evidence"), now });
  assert.equal(result.grade, "not-rated");
  assert.deepEqual(result.missingControls, ["audit_evidence"]);
  const weakened = controls.map(item => item.id === "authorization" ? { ...item, status: "designed" } : item);
  assert.notEqual(calculateAssuranceGrade({ controls: weakened, now }).grade, "A");
});

test("expired evidence cannot earn points", () => {
  const stale = controls.map(item => ({ ...item, lastVerifiedAt: "2024-01-01T00:00:00Z" }));
  const result = calculateAssuranceGrade({ controls: stale, now });
  assert.equal(result.grade, "not-rated");
  assert.equal(result.score, 0);
});

test("S is not granted without independent assessment", () => {
  const result = calculateAssuranceGrade({ controls, now });
  assert.equal(result.grade, "A");
  assert.equal(result.independentAssessmentRecorded, false);
  assert.equal(result.externalCertification, false);
});
