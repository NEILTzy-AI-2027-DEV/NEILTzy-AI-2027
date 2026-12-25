const CONNECTOR_ID = /^[a-z][a-z0-9._-]{1,63}$/;

export class ConnectorPolicy {
  #connectors = new Map();

  register({ id, service, operations, requiredScopes = [], dataClasses = ["public"], enabled = false } = {}) {
    if (!CONNECTOR_ID.test(id || "")) throw new TypeError("connector_id_invalid");
    if (this.#connectors.has(id)) throw new Error("connector_already_registered");
    if (!service || !Array.isArray(operations) || operations.length === 0) {
      throw new TypeError("connector_service_and_operations_required");
    }
    this.#connectors.set(id, Object.freeze({
      id, service: String(service),
      operations: Object.freeze([...new Set(operations)]),
      requiredScopes: Object.freeze([...new Set(requiredScopes)]),
      dataClasses: Object.freeze([...new Set(dataClasses)]),
      enabled: enabled === true
    }));
    return this.get(id);
  }

  get(id) { return this.#connectors.get(id) || null; }
  list() { return [...this.#connectors.values()].map((x) => ({ ...x })); }

  authorize({ connectorId, operation, principal, grantedScopes = [], resourceOwnerId } = {}) {
    const connector = this.get(connectorId);
    if (!connector || !connector.enabled) return { allowed: false, reason: "connector_unavailable" };
    if (!principal?.authenticated || !principal.subject || !principal.tenantId) {
      return { allowed: false, reason: "trusted_principal_required" };
    }
    if (resourceOwnerId && resourceOwnerId !== principal.subject) {
      return { allowed: false, reason: "resource_owner_mismatch" };
    }
    if (!connector.operations.includes(operation)) return { allowed: false, reason: "operation_not_allowlisted" };
    const scopes = new Set(Array.isArray(grantedScopes) ? grantedScopes : []);
    if (!connector.requiredScopes.every((scope) => scopes.has(scope))) {
      return { allowed: false, reason: "oauth_scope_missing" };
    }
    return { allowed: true, reason: "authorized", service: connector.service };
  }
}

// OAuth code exchange, state/PKCE/issuer/audience validation, encrypted token storage,
// refresh and revocation belong in the provider-specific server-side OAuth adapter.
// Never place access or refresh tokens in browser storage or source control.
