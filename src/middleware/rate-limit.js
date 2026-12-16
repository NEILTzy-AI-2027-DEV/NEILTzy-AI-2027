
const DEFAULT_LIMIT = 30;
const DEFAULT_WINDOW = 60;

export async function checkRateLimit(
  env,
  identifier,
  limit = DEFAULT_LIMIT,
  windowSeconds = DEFAULT_WINDOW
) {
  if (!env.RATE_LIMIT) {
    throw new Error("KV Rate Limit belum dikonfigurasi.");
  }

  if (
    typeof identifier !== "string" ||
    !identifier.trim()
  ) {
    throw new Error("Identifier tidak valid.");
  }

  const windowId = Math.floor(
    Date.now() / (windowSeconds * 1000)
  );

  const key = `rate:${identifier}:${windowId}`;

  const current = Number(
    await env.RATE_LIMIT.get(key) || 0
  );

  if (current >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfter: windowSeconds -
        Math.floor((Date.now() / 1000) % windowSeconds)
    };
  }

  await env.RATE_LIMIT.put(
    key,
    String(current + 1),
    {
      expirationTtl: windowSeconds * 2
    }
  );

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - current - 1),
    retryAfter: 0
  };
}
