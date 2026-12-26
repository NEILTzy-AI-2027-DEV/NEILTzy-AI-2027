const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,127}$/;
const SOURCES = new Set(["official_api_terms", "oauth_consent", "written_contract", "open_license", "public_domain_evidence", "user_owned_resource", "partner_authorization"]);
const STATUSES = new Set(["draft", "pending_review", "active", "suspended", "revoked", "expired"]);
const nonEmpty = (v) => typeof v === "string" && v.trim().length > 0;
function asTime(v) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") { const n = Date.parse(v); return Number.isFinite(n) ? n : NaN; }
  return NaN;
}

/** Fail-closed check. All principal and grant inputs must come from trusted server-side services. */
export function evaluateAccessGrant({ request, grant, principal, now = Date.now() } = {}) {
  const deny = (reason) => ({ allowed: false, reason });
  if (!request || !grant || !principal) return deny("request_grant_and_principal_required");
  if (principal.authenticated !== true || !nonEmpty(principal.subject) || !nonEmpty(principal.tenantId)) return deny("trusted_authenticated_principal_required");
  if (!nonEmpty(request.resourceId) || !nonEmpty(request.action) || !nonEmpty(request.purpose)) return deny("resource_action_and_purpose_required");
  if (!ID.test(grant.grantId || "") || !ID.test(grant.resourceId || "")) return deny("grant_identity_invalid");
  if (grant.status !== "active" || !STATUSES.has(grant.status)) return deny("grant_not_active");
  if (grant.resourceId !== request.resourceId) return deny("resource_mismatch");
  if (!Array.isArray(grant.actions) || !grant.actions.includes(request.action)) return deny("action_not_granted");
  if (grant.granteeSubject !== principal.subject || grant.tenantId !== principal.tenantId) return deny("grantee_or_tenant_mismatch");
  if (!SOURCES.has(grant.sourceType)) return deny("recognized_authorization_source_required");
  if (!nonEmpty(grant.grantor) || !nonEmpty(grant.evidenceRef)) return deny("grantor_and_evidence_reference_required");
  if (grant.verified !== true || !nonEmpty(grant.verifiedBy) || grant.verifiedBy === principal.subject) return deny("independent_grant_verification_required");
  const startsAt = asTime(grant.startsAt), expiresAt = asTime(grant.expiresAt);
  if (!Number.isFinite(startsAt) || !Number.isFinite(expiresAt) || startsAt > now || expiresAt <= now) return deny("grant_outside_validity_window");
  if (!Array.isArray(grant.allowedPurposes) || !grant.allowedPurposes.includes(request.purpose)) return deny("purpose_not_authorized");
  if (Array.isArray(grant.deniedActions) && grant.deniedActions.includes(request.action)) return deny("action_explicitly_denied");
  if (grant.maxDataClass && request.dataClass) {
    const order = ["public", "internal", "confidential", "restricted"];
    if (order.indexOf(request.dataClass) < 0 || order.indexOf(grant.maxDataClass) < 0 || order.indexOf(request.dataClass) > order.indexOf(grant.maxDataClass)) return deny("data_class_exceeds_grant");
  }
  return { allowed: true, reason: "verified_grant_matches_request", grantId: grant.grantId, sourceType: grant.sourceType, expiresAt };
}

export function validateAssetRightsRecord(record = {}) {
  const errors = [];
  if (!ID.test(record.assetId || "")) errors.push("asset_id_invalid");
  if (!nonEmpty(record.assetType)) errors.push("asset_type_required");
  if (!nonEmpty(record.title)) errors.push("asset_title_required");
  if (!nonEmpty(record.rightsHolder)) errors.push("rights_holder_required");
  if (!["owned", "licensed", "open_license", "public_domain", "third_party_restricted", "unknown"].includes(record.rightsBasis)) errors.push("rights_basis_invalid");
  if (!nonEmpty(record.provenanceRef)) errors.push("provenance_evidence_required");
  if (["licensed", "open_license"].includes(record.rightsBasis) && (!nonEmpty(record.licenseId) || !nonEmpty(record.licenseEvidenceRef))) errors.push("license_terms_and_evidence_required");
  if (record.rightsBasis === "public_domain" && !nonEmpty(record.publicDomainEvidenceRef)) errors.push("public_domain_evidence_required");
  if (["unknown", "third_party_restricted"].includes(record.rightsBasis)) errors.push("asset_not_cleared_for_reuse");
  if (!Array.isArray(record.permittedUses) || record.permittedUses.length === 0) errors.push("permitted_uses_required");
  if (record.commercialUse === true && record.commercialUseCleared !== true) errors.push("commercial_use_not_cleared");
  return { valid: errors.length === 0, errors };
}

export function validateServiceAccessProfile(profile = {}) {
  const errors = [];
  if (!ID.test(profile.serviceId || "")) errors.push("service_id_invalid");
  if (!nonEmpty(profile.serviceName)) errors.push("service_name_required");
  if (!["official_api", "oauth", "open_data", "partner_api", "user_export"].includes(profile.accessMethod)) errors.push("approved_access_method_required");
  if (!nonEmpty(profile.termsUrl) && profile.accessMethod !== "user_export") errors.push("terms_or_authorization_reference_required");
  if (!Array.isArray(profile.allowedOperations) || profile.allowedOperations.length === 0) errors.push("explicit_operation_allowlist_required");
  if (profile.accessMethod === "oauth" && (!nonEmpty(profile.authorizationServer) || !Array.isArray(profile.scopes) || profile.scopes.length === 0 || profile.scopes.some((s) => !nonEmpty(s) || s === "*"))) errors.push("oauth_issuer_and_exact_scopes_required");
  if (profile.credentialMode && !["server_secret_manager", "oauth_token_vault", "short_lived_workload_identity", "none"].includes(profile.credentialMode)) errors.push("credential_mode_not_supported");
  return { valid: errors.length === 0, errors };
}
export const TRUST_RIGHTS_ACCESS_POLICY_VERSION = "1.0.0";
