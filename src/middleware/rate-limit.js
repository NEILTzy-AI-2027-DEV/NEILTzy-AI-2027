export async function enforceRateLimit(env, bindingName, key) {
  const limiter = env[bindingName];

  // Fail closed: production must have the binding declared in wrangler.jsonc.
  if (!limiter || typeof limiter.limit !== "function") {
    console.error("Rate limit binding unavailable:", bindingName);
    return Response.json(
      { success: false, error: "Perlindungan batas permintaan belum tersedia." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const result = await limiter.limit({ key: String(key || "unknown") });
    if (!result.success) {
      return Response.json(
        { success: false, error: "Terlalu banyak permintaan. Coba lagi sebentar." },
        {
          status: 429,
          headers: {
            "Retry-After": "60",
            "Cache-Control": "no-store"
          }
        }
      );
    }
    return null;
  } catch (error) {
    console.error("Rate limit check failed:", error);
    return Response.json(
      { success: false, error: "Perlindungan permintaan sedang tidak tersedia." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
