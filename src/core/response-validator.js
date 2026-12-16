
const MAX_RESPONSE_LENGTH = 30000;

export function validateAIResponse(response) {
  if (typeof response !== "string") {
    return {
      valid: false,
      reason: "invalid_response_type"
    };
  }

  const normalized = response.trim();

  if (!normalized) {
    return {
      valid: false,
      reason: "empty_response"
    };
  }

  if (normalized.length > MAX_RESPONSE_LENGTH) {
    return {
      valid: false,
      reason: "response_too_long"
    };
  }

  return {
    valid: true,
    response: normalized,
    length: normalized.length
  };
}

export function validateProviderResult(result) {
  if (!result || typeof result !== "object") {
    return {
      valid: false,
      reason: "invalid_provider_result"
    };
  }

  const validation = validateAIResponse(
    result.response
  );

  if (!validation.valid) {
    return validation;
  }

  return {
    valid: true,
    provider: result.provider || "unknown",
    response: validation.response,
    length: validation.length
  };
}
