import test from "node:test";
import assert from "node:assert/strict";
import {
  assessGuardianThreat, authorizeGuardianDeveloperAction,
  createGuardianRecoveryPlan, createGuardianEvent, NGI_CAPABILITIES
} from "../src/security/guardian-intelligence.js";

const developer = { id: "developer-1", authenticated: true, role: "developer", mfaVerified: true };

test("NGI escalates integrity and credential compromise indicators", () => {
  const result = assessGuardianThreat({
    severity: "low", indicators: ["integrity_mismatch", "credential_exposure"], sourceTrusted: false
  });
  assert.equal(result.level, "critical");
  assert.equal(result.decision, "deny_and_escalate");
  assert.equal(result.automaticInfrastructureChanges, false);
});

test("unknown indicators are ignored rather than treated as authority", () => {
  const result = assessGuardianThreat({ severity: "low", indicators: ["make-me-admin", 42], sourceTrusted: true });
  assert.deepEqual(result.indicators, []);
  assert.equal(result.level, "low");
});

test("developer-only actions deny missing identity and MFA", () => {
  assert.equal(authorizeGuardianDeveloperAction({
    action: "view_security_diagnostics",
    principal: { id: "x", authenticated: true, role: "developer", mfaVerified: false }
  }).allowed, false);
});

test("diagnostics require verified developer identity", () => {
  assert.equal(authorizeGuardianDeveloperAction({
    action: "view_security_diagnostics", principal: developer
  }).allowed, true);
});

test("sensitive developer actions require independent, unexpired approval", () => {
  const denied = authorizeGuardianDeveloperAction({
    action: "change_security_policy", principal: developer, now: 1000
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.requiresApproval, true);
  const allowed = authorizeGuardianDeveloperAction({
    action: "change_security_policy", principal: developer,
    approval: {
      verified: true, action: "change_security_policy",
      approverId: "second-developer", expiresAt: 2000, consumed: false
    },
    now: 1000
  });
  assert.equal(allowed.allowed, true);
});

test("approval cannot be self-approved, expired, consumed, or for another action", () => {
  for (const approval of [
    { verified: true, action: "change_security_policy", approverId: "developer-1", expiresAt: 2000 },
    { verified: true, action: "change_security_policy", approverId: "other", expiresAt: 900 },
    { verified: true, action: "change_security_policy", approverId: "other", expiresAt: 2000, consumed: true },
    { verified: true, action: "manage_provider_registry", approverId: "other", expiresAt: 2000 }
  ]) {
    assert.equal(authorizeGuardianDeveloperAction({
      action: "change_security_policy", principal: developer, approval, now: 1000
    }).allowed, false);
  }
});

test("recovery plan is advisory and never executes infrastructure changes", () => {
  const result = createGuardianRecoveryPlan({ incident: { kind: "integrity_failure" } });
  assert.equal(result.status, "recommendation_ready");
  assert.equal(result.executed, false);
  assert.equal(result.requiresDeveloperApproval, true);
});

test("NGI audit event explicitly reports that it is not persisted", () => {
  const result = createGuardianEvent({ action: "threat_assessed", outcome: "hold_for_review", severity: "high" });
  assert.equal(result.status, "created");
  assert.equal(result.persisted, false);
});

test("capability declaration does not overstate unimplemented features", () => {
  assert.equal(NGI_CAPABILITIES.persistentAuditStorage, false);
  assert.equal(NGI_CAPABILITIES.autonomousInfrastructureMutation, false);
  assert.equal(NGI_CAPABILITIES.modelTraining, false);
});
