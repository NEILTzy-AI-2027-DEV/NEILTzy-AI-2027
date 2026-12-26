import test from "node:test";
import assert from "node:assert/strict";
import { CapabilityRegistry } from "../src/platform/capability-registry.js";
import { validateModelManifest, createModelRecord } from "../src/platform/model-integrity.js";
import { ConnectorPolicy } from "../src/platform/connector-policy.js";
import { ResourceBudget } from "../src/platform/resource-budget.js";
import { createAuditRecord, persistAuditRecord } from "../src/platform/audit-sink.js";
import { authorizeDeviceCommand } from "../src/platform/device-safety.js";

const principal = { authenticated: true, subject: "user-1", tenantId: "tenant-1" };

test("capability registry denies missing principal, scopes, and unlisted operations", () => {
  const registry = new CapabilityRegistry();
  registry.register({ id: "files", kind: "connector", operations: ["list.read"], requiredScopes: ["files.read"], enabled: true });
  assert.equal(registry.authorize({ capabilityId: "files", operation: "list.read" }).reason, "trusted_principal_required");
  assert.equal(registry.authorize({ capabilityId: "files", operation: "delete", principal, grantedScopes: ["files.read"] }).reason, "operation_not_allowlisted");
  assert.equal(registry.authorize({ capabilityId: "files", operation: "list.read", principal }).reason, "scope_missing");
  assert.equal(registry.authorize({ capabilityId: "files", operation: "list.read", principal, grantedScopes: ["files.read"] }).allowed, true);
});

test("high-risk capability requires independent, unexpired approval", () => {
  const registry = new CapabilityRegistry();
  registry.register({ id: "policy", operations: ["policy.change"], risk: "critical", enabled: true });
  const base = { capabilityId: "policy", operation: "policy.change", principal };
  assert.equal(registry.authorize(base).reason, "independent_approval_required");
  assert.equal(registry.authorize({ ...base, approval: { verified: true, independent: true, subject: "user-1", tenantId: "tenant-1", capabilityId: "policy", operation: "policy.change", expiresAt: Date.now() + 10000 } }).allowed, false);
  assert.equal(registry.authorize({ ...base, approval: { verified: true, independent: true, subject: "reviewer-2", tenantId: "tenant-1", capabilityId: "policy", operation: "policy.change", expiresAt: Date.now() + 10000 } }).allowed, true);
});

test("model manifest requires HTTPS, identity, version, and declared capabilities", () => {
  const manifest = { providerId: "provider-x", modelId: "model-y", version: "2026-12", endpoint: "https://inference.example/v1", capabilities: ["chat"], enabled: true };
  assert.equal(validateModelManifest(manifest).valid, true);
  assert.equal(createModelRecord(manifest).enabled, true);
  assert.equal(validateModelManifest({ ...manifest, endpoint: "http://insecure.example" }).valid, false);
  assert.throws(() => createModelRecord({ ...manifest, endpoint: "http://insecure.example" }), /model_manifest_rejected/);
});

test("connector policy enforces exact scopes, operations, and tenant identity", () => {
  const policy = new ConnectorPolicy();
  policy.register({ id: "drive", service: "Google Drive", operations: ["files.list"], requiredScopes: ["drive.read"], enabled: true });
  assert.equal(policy.authorize({ connectorId: "drive", operation: "files.list", principal, grantedScopes: ["drive.read"] }).allowed, true);
  assert.equal(policy.authorize({ connectorId: "drive", operation: "files.delete", principal, grantedScopes: ["drive.read"] }).reason, "operation_not_allowlisted");
  assert.equal(policy.authorize({ connectorId: "drive", operation: "files.list", principal, grantedScopes: ["*"] }).reason, "oauth_scope_missing");
  assert.equal(policy.authorize({ connectorId: "drive", operation: "files.list", principal: { ...principal, tenantId: "" }, grantedScopes: ["drive.read"] }).reason, "trusted_principal_required");
});

test("resource budget rejects invalid and over-limit reservations", () => {
  const budget = new ResourceBudget({ maxRequests: 2, maxUnits: 10, windowMs: 1000 });
  assert.equal(budget.reserve({ tenantId: "tenant-1", units: 4, now: 100 }).allowed, true);
  assert.equal(budget.reserve({ tenantId: "tenant-1", units: 6, now: 101 }).allowed, true);
  assert.equal(budget.reserve({ tenantId: "tenant-1", units: 1, now: 102 }).reason, "budget_exceeded");
  assert.equal(budget.reserve({ tenantId: "tenant-2", units: 0, now: 102 }).reason, "invalid_budget_request");
});

test("audit persistence is never claimed without a durable sink", async () => {
  const record = createAuditRecord({ eventId: "evt-1", actorId: "user-1", tenantId: "tenant-1", action: "connector.read", outcome: "denied", policyVersion: "v1" });
  assert.deepEqual(await persistAuditRecord(record), { persisted: false, reason: "durable_audit_sink_not_configured" });
  let stored = null;
  assert.deepEqual(await persistAuditRecord(record, async (entry) => { stored = entry; }), { persisted: true });
  assert.equal(stored.eventId, "evt-1");
});

test("device commands fail closed unless device and interlocks are trusted", () => {
  const device = { id: "robot-1", tenantId: "tenant-1", enrolled: true, authenticated: true, emergencyStop: false, interlockReady: true };
  assert.equal(authorizeDeviceCommand({ command: "status.read", device, principal }).allowed, true);
  assert.equal(authorizeDeviceCommand({ command: "motor.move", device, principal }).reason, "physical_action_requires_independent_approval");
  assert.equal(authorizeDeviceCommand({ command: "status.read", device: { ...device, emergencyStop: true }, principal }).reason, "safety_interlock_active");
});
