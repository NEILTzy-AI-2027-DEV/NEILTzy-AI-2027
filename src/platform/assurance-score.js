const WEIGHTS = Object.freeze({
  identity_access: 15,
  authorization: 15,
  secrets_crypto: 10,
  network_security: 10,
  data_privacy: 10,
  audit_evidence: 10,
  supply_chain: 10,
  incident_recovery: 5,
  model_governance: 5,
  rights_partnerships: 5,
  independent_assessment: 5
});
const STATUS_SCORE = Object.freeze({
  not_implemented: 0,
  designed: 0.2,
  implemented: 0.5,
  tested: 0.8,
  independently_verified: 1
});
const CRITICAL = new Set(["identity_access","authorization","secrets_crypto","network_security","data_privacy","audit_evidence","supply_chain"]);

function freshEvidence(control, now, maxAgeDays) {
  if (typeof control.evidenceRef !== "string" || !control.evidenceRef.trim()) return false;
  const stamp = Date.parse(control.lastVerifiedAt || "");
  if (!Number.isFinite(stamp) || stamp > now) return false;
  return now - stamp <= maxAgeDays * 86400000;
}

/**
 * Internal engineering maturity estimate only. It is not a certification or compliance opinion.
 * Scores are meaningful only when control evidence has been independently reviewed.
 */
export function calculateAssuranceGrade({ controls = [], independentAssessment = null, now = Date.now(), maxEvidenceAgeDays = 365 } = {}) {
  const expected = Object.keys(WEIGHTS);
  const byId = new Map(controls.filter(item => item && typeof item.id === "string").map(item => [item.id, item]));
  const missing = expected.filter(id => !byId.has(id));
  const evaluated = expected.map(id => {
    const control = byId.get(id);
    const status = control?.status;
    const validStatus = Object.hasOwn(STATUS_SCORE, status);
    const evidenceFresh = validStatus && freshEvidence(control, now, maxEvidenceAgeDays);
    const score = evidenceFresh ? STATUS_SCORE[status] * WEIGHTS[id] : 0;
    return { id, weight: WEIGHTS[id], status: validStatus ? status : "not_implemented", evidenceFresh, score };
  });
  const raw = evaluated.reduce((sum, item) => sum + item.score, 0);
  const score = Math.round(raw * 100) / 100;
  const criticalBlockers = evaluated.filter(item => CRITICAL.has(item.id) && (!item.evidenceFresh || !["tested","independently_verified"].includes(item.status))).map(item => item.id);
  const independentScopeValid = independentAssessment?.completed === true &&
    typeof independentAssessment.assessor === "string" && independentAssessment.assessor.trim().length > 0 &&
    typeof independentAssessment.scope === "string" && independentAssessment.scope.trim().length > 0 &&
    independentAssessment.assessor !== independentAssessment.systemOwner;
  const allCriticalIndependentlyVerified = evaluated.filter(item => CRITICAL.has(item.id))
    .every(item => item.status === "independently_verified" && item.evidenceFresh);
  let grade = "not-rated";
  if (missing.length === 0 && criticalBlockers.length === 0 && score >= 85) grade = "A";
  if (grade === "A" && score >= 95 && allCriticalIndependentlyVerified && independentScopeValid) grade = "S";
  return {
    scheme: "NEILTzy Internal Engineering Assurance",
    schemeVersion: "1.0.0",
    grade,
    score,
    maxScore: 100,
    missingControls: missing,
    criticalBlockers,
    controls: evaluated,
    independentAssessmentRecorded: independentScopeValid,
    externalCertification: false,
    disclaimer: "Internal evidence-based engineering maturity estimate only; not a legal accreditation, ISO certificate, SOC 2 report, government approval, or provider endorsement."
  };
}
