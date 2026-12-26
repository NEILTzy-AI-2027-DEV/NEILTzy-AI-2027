const ID = /^[a-z][a-z0-9._-]{1,63}$/;

export class CapabilityRegistry {
  #items = new Map();

  register(definition) {
    if (!definition || !ID.test(definition.id || "")) throw new TypeError("invalid_capability_id");
    if (this.#items.has(definition.id)) throw new Error("capability_already_registered");
    if (!Array.isArray(definition.operations) || definition.operations.length === 0) {
      throw new TypeError("capability_operations_required");
    }
    const operations = [...new Set(definition.operations)];
    if (operations.some((op) => typeof op !== "string" || !ID.test(op))) {
      throw new TypeError("invalid_capability_operation");
    }
    this.#items.set(definition.id, Object.freeze({
      id: definition.id,
      kind: String(definition.kind || "tool"),
      operations: Object.freeze(operations),
      requiredScopes: Object.freeze([...new Set(definition.requiredScopes || [])]),
      risk: definition.risk || "low",
      enabled: definition.enabled === true
    }));
    return this.get(definition.id);
  }

  get(id) { return this.#items.get(id) || null; }
  list() { return [...this.#items.values()].map((item) => ({ ...item })); }

  authorize({ capabilityId, operation, principal, grantedScopes = [], approval = null } = {}) {
    const item = this.get(capabilityId);
    if (!item || !item.enabled) return { allowed: false, reason: "capability_unavailable" };
    if (!principal || principal.authenticated !== true || !principal.subject || !principal.tenantId) {
      return { allowed: false, reason: "trusted_principal_required" };
    }
    if (!item.operations.includes(operation)) return { allowed: false, reason: "operation_not_allowlisted" };
    const scopes = new Set(Array.isArray(grantedScopes) ? grantedScopes : []);
    if (!item.requiredScopes.every((scope) => scopes.has(scope))) {
      return { allowed: false, reason: "scope_missing" };
    }
    if (item.risk === "high" || item.risk === "critical") {
      const validApproval = approval
        && approval.verified === true
        && approval.independent === true
        && approval.subject !== principal.subject
        && approval.tenantId === principal.tenantId
        && approval.capabilityId === capabilityId
        && approval.operation === operation
        && Number.isFinite(approval.expiresAt)
        && approval.expiresAt > Date.now();
      if (!validApproval) return { allowed: false, reason: "independent_approval_required" };
    }
    return { allowed: true, reason: "authorized" };
  }
}
