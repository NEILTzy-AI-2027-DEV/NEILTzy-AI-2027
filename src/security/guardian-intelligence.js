/**
 * NEILTzy Guardian Intelligence (NGI)
 * Deterministic protection primitives. No self-granted authority, recovery
 * execution, infrastructure mutation, or model training is performed here.
 */

const KNOWN_INDICATORS = new Set([
  "credential_exposure", "invalid_signature", "integrity_mismatch",
  "repeated_auth_failures", "unexpected_admin_action",
  "provider_compromise", "anomalous_network_activity"
]);
const DEVELOPER_ONLY_ACTIONS = new Set([
  "view_security_diagnostics", "rotate_service_credentials",
  "restore_trusted_configuration", "isolate_compromised_component",
  "change_security_policy", "manage_provider_registry"
]);
const APPROVAL_REQUIRED_ACTIONS = new Set([
  "rotate_service_credentials", "restore_trusted_configuration",
  "isolate_compromised_component", "change_security_policy",
  "manage_provider_registry"
]);
const SEVERITY_RANK = Object.freeze({ low: 0, medium: 1, high: 2, critical: 3 });

function normalizeSeverity(value) {
  return Object.hasOwn(SEVERITY_RANK, value) ? value : "medium";
}

/** Deterministic triage of supplied signals; not an ML detector or safety proof. */
export function assessGuardianThreat({ severity = "low", indicators = [], sourceTrusted = false } = {}) {
  const recognized = [...new Set(
    (Array.isArray(indicators) ? indicators : [])
      .filter((item) => typeof item === "string")
      .map((item) => item.trim().toLowerCase())
      .filter((item) => KNOWN_INDICATORS.has(item))
  )];
  let level = normalizeSeverity(severity);
  if (recognized.some((item) => [
    "invalid_signature", "integrity_mismatch", "credential_exposure"
  ].includes(item))) {
    level = "critical";
  } else if (!sourceTrusted && recognized.length > 0 && SEVERITY_RANK[level] < 2) {
    level = "high";
  }
  return Object.freeze({
    component: "NEILTzy Guardian Intelligence",
    level,
    decision: level === "critical" ? "deny_and_escalate"
      : level === "high" ? "hold_for_review"
      : level === "medium" ? "monitor" : "record",
    indicators: recognized,
    sourceTrusted: sourceTrusted === true,
    automaticInfrastructureChanges: false,
    requiresHumanReview: level === "high" || level === "critical"
  });
}

/**
 * principal and approval MUST come from trusted server-side auth/approval
 * services. Never build them from request JSON, query parameters, or headers.
 */
export function authorizeGuardianDeveloperAction({ action, principal, approval = null, now = Date.now() } = {}) {
  if (typeof action !== "string" || !DEVELOPER_ONLY_ACTIONS.has(action)) {
    return Object.freeze({ allowed: false, reason: "unknown_or_unlisted_action" });
  }
  if (!principal || principal.authenticated !== true || principal.role !== "developer" ||
      principal.mfaVerified !== true || typeof principal.id !== "string" || !principal.id) {
    return Object.freeze({ allowed: false, reason: "verified_developer_mfa_required" });
  }
  if (APPROVAL_REQUIRED_ACTIONS.has(action)) {
    const validApproval = approval && approval.verified === true &&
      approval.action === action && typeof approval.approverId === "string" &&
      approval.approverId !== principal.id && Number.isFinite(approval.expiresAt) &&
      approval.expiresAt > now && approval.consumed !== true;
    if (!validApproval) {
      return Object.freeze({
        allowed: false,
        requiresApproval: true,
        reason: "independent_unexpired_approval_required"
      });
    }
  }
  return Object.freeze({
    allowed: true,
    requiresApproval: APPROVAL_REQUIRED_ACTIONS.has(action),
    reason: "verified_developer_authorized",
    action
  });
}

/** Advisory only. Recovery execution belongs to a separately permissioned service. */
export function createGuardianRecoveryPlan({ incident = {} } = {}) {
  const kind = typeof incident.kind === "string" ? incident.kind : "unknown";
  const plans = {
    credential_compromise: [
      "Revoke affected sessions and tokens through the identity provider.",
      "Rotate affected credentials through the approved secret manager.",
      "Review access logs and verify account ownership."
    ],
    integrity_failure: [
      "Stop promotion of the affected release.",
      "Compare artifacts against a trusted signed release.",
      "Restore only from a verified backup or known-good release."
    ],
    provider_outage: [
      "Mark the provider unavailable without changing NEILTzy identity.",
      "Use an explicitly configured alternate provider if policy permits.",
      "Preserve request state and report degraded capability."
    ],
    suspicious_activity: [
      "Preserve relevant logs and request metadata.",
      "Restrict the affected session or component pending review.",
      "Require developer review before destructive remediation."
    ]
  };
  return Object.freeze({
    component: "NEILTzy Guardian Intelligence",
    incidentKind: kind,
    status: plans[kind] ? "recommendation_ready" : "manual_triage_required",
    actions: plans[kind] || [
      "Preserve evidence.", "Avoid destructive changes.",
      "Escalate to an authenticated developer for triage."
    ],
    executed: false,
    requiresDeveloperApproval: true
  });
}

export function createGuardianEvent({ action, outcome, actor = "system", severity = "low", correlationId = null } = {}) {
  if (typeof action !== "string" || typeof outcome !== "string") {
    return Object.freeze({ status: "invalid_event" });
  }
  return Object.freeze({
    status: "created",
    persisted: false,
    event: Object.freeze({
      component: "NEILTzy Guardian Intelligence",
      action,
      outcome,
      actor: typeof actor === "string" ? actor : "system",
      severity: normalizeSeverity(severity),
      correlationId: typeof correlationId === "string" ? correlationId : null,
      timestamp: new Date().toISOString()
    })
  });
}

export const NGI_CAPABILITIES = Object.freeze({
  threatTriage: true,
  developerActionAuthorization: true,
  recoveryRecommendations: true,
  persistentAuditStorage: false,
  autonomousInfrastructureMutation: false,
  modelTraining: false
});
