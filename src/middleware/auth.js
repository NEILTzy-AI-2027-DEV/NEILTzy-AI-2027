export const SESSION_COOKIE_NAME = "neiltzy_session";

export async function hashSessionToken(token) {
  const encoded = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function readSessionCookie(request) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const cookie = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith(SESSION_COOKIE_NAME + "="));
  try { return cookie ? decodeURIComponent(cookie.slice(SESSION_COOKIE_NAME.length + 1)) : ""; } catch (_) { return ""; }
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
  const token = readSessionCookie(request);
  if (!token) return authError("Cookie sesi autentikasi diperlukan.", 401);
  if (!/^[a-f0-9]{64}$/i.test(token)) return authError("Token tidak valid.", 401);

  try {
    const tokenHash = await hashSessionToken(token);
    const now = new Date().toISOString();
    const session = await env.DB.prepare(`
      SELECT s.id AS session_id, s.user_id, u.name, u.email, u.account_status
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
    return { authenticated: true, userId: session.user_id, sessionId: session.session_id, user: { id: session.user_id, name: session.name || "", email: session.email || "" } };
  } catch (error) {
    console.error("Authentication Error:", error);
    return authError("Gagal memverifikasi autentikasi.", 500);
  }
}
