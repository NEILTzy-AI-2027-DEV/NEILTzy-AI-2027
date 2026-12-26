const MODEL_ID = /^[a-z0-9][a-z0-9._/-]{1,127}$/i;
const DIGEST = /^sha256:[a-f0-9]{64}$/i;

export function validateModelManifest(manifest = {}) {
  const errors = [];
  if (!MODEL_ID.test(manifest.providerId || "")) errors.push("provider_id_invalid");
  if (!MODEL_ID.test(manifest.modelId || "")) errors.push("model_id_invalid");
  if (typeof manifest.version !== "string" || !manifest.version.trim()) errors.push("version_required");
  if (typeof manifest.endpoint !== "string") errors.push("endpoint_required");
  else {
    try {
      const url = new URL(manifest.endpoint);
      if (url.protocol !== "https:") errors.push("endpoint_https_required");
      if (url.username || url.password) errors.push("endpoint_credentials_forbidden");
      if (url.hash) errors.push("endpoint_fragment_forbidden");
    } catch { errors.push("endpoint_invalid"); }
  }
  if (manifest.artifactDigest && !DIGEST.test(manifest.artifactDigest)) errors.push("artifact_digest_invalid");
  if (!Array.isArray(manifest.capabilities) || manifest.capabilities.length === 0) errors.push("capabilities_required");
  return { valid: errors.length === 0, errors };
}

export function createModelRecord(manifest) {
  const result = validateModelManifest(manifest);
  if (!result.valid) {
    const error = new Error("model_manifest_rejected");
    error.details = result.errors;
    throw error;
  }
  return Object.freeze({
    providerId: manifest.providerId,
    modelId: manifest.modelId,
    version: manifest.version,
    endpoint: manifest.endpoint,
    artifactDigest: manifest.artifactDigest || null,
    capabilities: Object.freeze([...new Set(manifest.capabilities)]),
    dataClasses: Object.freeze([...(manifest.dataClasses || [])]),
    enabled: manifest.enabled === true,
    secretBinding: manifest.secretBinding || null
  });
}

// Secret values must be injected by the platform secret manager at runtime.
// This module deliberately never accepts or stores credential values.
