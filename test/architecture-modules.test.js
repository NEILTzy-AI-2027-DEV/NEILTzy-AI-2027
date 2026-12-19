import test from "node:test";
import assert from "node:assert/strict";
import { bootstrapNeiltzyRequest } from "../src/core/bootstrap.js";
import { checkPermission } from "../src/security/permissions.js";
import { inspectPrivacy } from "../src/security/privacy-guard.js";
import { getSandboxPolicy, authorizeSandboxRun } from "../src/security/sandbox-manager.js";
import { buildResearchPlan, verifyResearchEvidence } from "../src/engines/research-engine.js";
import { createLearningRecord } from "../src/intelligence/learning-engine.js";
import { getModelRuntimeStatus } from "../src/intelligence/model-engine.js";
import { buildHealthSnapshot } from "../src/monitoring/health-monitor.js";
import { measureDuration } from "../src/monitoring/performance-monitor.js";
import { createAuditEvent } from "../src/monitoring/audit-log.js";

test("bootstrap builds NEILTzy-owned plan and reasoning frame", () => {
  const result=bootstrapNeiltzyRequest({message:"Analisis strategi ini",teacherConsultation:true});
  assert.equal(result.bootstrapped,true);
  assert.equal(result.identity,"NEILTzy Core");
  assert.equal(result.context.message,"Analisis strategi ini");
  assert.equal(result.plan.teacherConsultationRequested,true);
  assert.equal(result.decision.authority,"NEILTzy Core");
});

test("permissions require approval for consequential actions", () => {
  assert.equal(checkPermission("calculate").allowed,true);
  assert.equal(checkPermission("write_production").allowed,false);
  assert.equal(checkPermission("write_production",true).allowed,true);
});

test("privacy guard detects credential-like strings", () => {
  assert.equal(inspectPrivacy("hello").safe,true);
  assert.equal(inspectPrivacy("api_key=secret-value").safe,false);
});

test("sandbox remains disabled until isolated runtime exists", () => {
  assert.equal(getSandboxPolicy().arbitraryCodeExecution,false);
  assert.equal(authorizeSandboxRun().allowed,false);
});

test("research plan does not claim evidence verification", () => {
  assert.equal(buildResearchPlan("bandingkan sumber").status,"plan_only");
  assert.equal(verifyResearchEvidence([{text:"claim",source:"url"}]).factualVerificationPerformed,false);
});

test("learning candidate requires consent, privacy and license review", () => {
  assert.equal(createLearningRecord({provider:"openai",prompt:"p",response:"r"}).status,"rejected");
  assert.equal(createLearningRecord({provider:"openai",prompt:"p",response:"r",consent:true,privacyReviewed:true,licenseReviewed:true}).trainingEligible,false);
});

test("model runtime reports no internal model unless endpoint and key exist", () => {
  assert.equal(getModelRuntimeStatus({}).configured,false);
  assert.equal(getModelRuntimeStatus({NEILTZY_MODEL_ENDPOINT:"https://example.test",NEILTZY_MODEL_API_KEY:"x"}).configured,true);
});

test("monitoring returns measurable status without claiming persistence", () => {
  assert.equal(buildHealthSnapshot({components:{core:true}}).status,"healthy");
  assert.equal(measureDuration(100,150).durationMs,50);
  assert.equal(createAuditEvent({action:"chat",outcome:"ok"}).persisted,false);
});
