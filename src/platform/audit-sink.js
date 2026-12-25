export function createAuditRecord({ eventId, actorId, tenantId, action, outcome, resourceId = null, policyVersion, timestamp = new Date().toISOString(), metadata = {} } = {}) {
  if (![eventId, actorId, tenantId, action, outcome, policyVersion].every((x) => typeof x === "string" && x.trim())) {
    throw new TypeError("audit_required_fields_missing");
  }
  return Object.freeze({
    eventId, actorId, tenantId, action, outcome, resourceId,
    policyVersion, timestamp,
    metadata: Object.freeze({ ...metadata })
  });
}

export async function persistAuditRecord(record, sink) {
  if (!record || typeof sink !== "function") {
    return { persisted: false, reason: "durable_audit_sink_not_configured" };
  }
  await sink(record);
  return { persisted: true };
}

// A hash chain alone is not durable or tamper-proof if the same application can rewrite
// the entire store. Production should use append-only permissions, independent retention,
// integrity checkpoints, and alerting outside the application trust boundary.
