import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAccessGrant, validateAssetRightsRecord, validateServiceAccessProfile } from "../src/platform/trust-rights-access.js";

const principal = { authenticated: true, subject: "user-1", tenantId: "tenant-1" };
const grant = {
  grantId: "grant-001", resourceId: "service:calendar", granteeSubject: "user-1", tenantId: "tenant-1",
  grantor: "Calendar Provider", sourceType: "oauth_consent", evidenceRef: "consent-record:abc123",
  verified: true, verifiedBy: "reviewer-2", status: "active", actions: ["events.list"],
  allowedPurposes: ["personal_productivity"], startsAt: "2026-01-01T00:00:00.000Z",
  expiresAt: "2027-01-01T00:00:00.000Z", maxDataClass: "confidential"
};

test("grant permits only matching identity, tenant, resource, action and purpose", () => {
  const request = { resourceId: "service:calendar", action: "events.list", purpose: "personal_productivity", dataClass: "internal" };
  assert.equal(evaluateAccessGrant({ request, grant, principal, now: Date.parse("2026-12-25T00:00:00Z") }).allowed, true);
  assert.equal(evaluateAccessGrant({ request: { ...request, action: "events.delete" }, grant, principal, now: Date.now() }).reason, "action_not_granted");
  assert.equal(evaluateAccessGrant({ request: { ...request, purpose: "marketing" }, grant, principal, now: Date.now() }).reason, "purpose_not_authorized");
});

test("grant fails closed for tenant mismatch, unverified grant and expiry", () => {
  const request = { resourceId: "service:calendar", action: "events.list", purpose: "personal_productivity" };
  assert.equal(evaluateAccessGrant({ request, grant, principal: { ...principal, tenantId: "other" }, now: Date.now() }).reason, "grantee_or_tenant_mismatch");
  assert.equal(evaluateAccessGrant({ request, grant: { ...grant, verified: false }, principal, now: Date.now() }).reason, "independent_grant_verification_required");
  assert.equal(evaluateAccessGrant({ request, grant: { ...grant, expiresAt: "2020-01-01" }, principal, now: Date.now() }).reason, "grant_outside_validity_window");
});

test("asset rights require provenance and cleared reuse basis", () => {
  const owned = { assetId: "asset-001", assetType: "source_code", title: "NEILTzy module", rightsHolder: "NEILTzy project owner", rightsBasis: "owned", provenanceRef: "git:commit:abc123", permittedUses: ["internal_development"] };
  assert.equal(validateAssetRightsRecord(owned).valid, true);
  assert.equal(validateAssetRightsRecord({ ...owned, rightsBasis: "unknown" }).valid, false);
  assert.equal(validateAssetRightsRecord({ ...owned, rightsBasis: "licensed" }).errors.includes("license_terms_and_evidence_required"), true);
  assert.equal(validateAssetRightsRecord({ ...owned, commercialUse: true }).errors.includes("commercial_use_not_cleared"), true);
});

test("service profiles require explicit authorized access and exact OAuth scopes", () => {
  const profile = { serviceId: "calendar-provider", serviceName: "Calendar Provider", accessMethod: "oauth", termsUrl: "https://provider.example/terms", authorizationServer: "https://provider.example/oauth", scopes: ["events.read"], allowedOperations: ["events.list"], credentialMode: "oauth_token_vault" };
  assert.equal(validateServiceAccessProfile(profile).valid, true);
  assert.equal(validateServiceAccessProfile({ ...profile, scopes: ["*"] }).valid, false);
  assert.equal(validateServiceAccessProfile({ ...profile, allowedOperations: [] }).valid, false);
  assert.equal(validateServiceAccessProfile({ ...profile, credentialMode: "browser-local-storage" }).valid, false);
});
