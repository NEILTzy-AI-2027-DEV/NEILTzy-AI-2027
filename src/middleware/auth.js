async function hashToken(token) {
  const encoded = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function authError(message, status, code) {
  return {
    authenticated: false,
    response: Response.json(
      { success: false, error: message, ...(code ? { blocked: true, code } : {}) },
      { status }
    )
  };
}

export async function authenticateRequest(request, env) {
  if (!env.DB) return authError("Database belum tersedia.", 503);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return authError("Token autentikasi diperlukan.", 401);
  }
  const token = authorization.slice(7).trim();
  if (!/^[a-f0-9]{64}$/i.test(token)) return authError("Token tidak valid.", 401);

  try {
    const tokenHash = await hashToken(token);
    const now = new Date().toISOString();
    const session = await env.DB.prepare(`
      SELECT s.user_id, u.account_status
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
        AND s.expires_at > ?
      LIMIT 1
    `).bind(tokenHash, now).first();

    if (!session) return authError("Sesi tidak valid atau sudah kedaluwarsa.", 401);
    if (session.account_status !== "active") {
      return authError(
        "Akun ini sedang dibatasi. Hubungi tim NEILTzy AI untuk pemeriksaan.",
        403,
        "ACCOUNT_SUSPENDED"
      );
    }
    return { authenticated: true, userId: session.user_id };
  } catch (error) {
    console.error("Authentication Error:", error);
    return authError("Gagal memverifikasi autentikasi.", 500);
  }
}
