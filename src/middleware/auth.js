export async function sha256Hex(input) {
  const data = new TextEncoder().encode(String(input));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function extractBearerToken(request) {
  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function verifySessionToken(env, rawToken) {
  if (!rawToken || typeof rawToken !== "string") {
    return { valid: false, error: "MISSING_TOKEN" };
  }
  if (!env?.DB) {
    return { valid: false, error: "DB_NOT_BOUND" };
  }

  const tokenHash = await sha256Hex(rawToken.trim());
  const nowIso = new Date().toISOString();
  const nowSec = Math.floor(Date.now() / 1000);
  const nowMs = Date.now();

  const session = await env.DB.prepare(
    `SELECT s.id, s.user_id, s.expires_at, u.email, u.name, u.role
     FROM sessions s
     LEFT JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1
     LIMIT 1`
  )
    .bind(tokenHash)
    .first();

  if (!session) {
    return { valid: false, error: "SESSION_NOT_FOUND" };
  }

  if (session.expires_at !== null && session.expires_at !== undefined) {
    const exp = session.expires_at;
    let expired = false;
    if (typeof exp === "number") {
      expired = exp > 1e12 ? exp <= nowMs : exp <= nowSec;
    } else if (typeof exp === "string") {
      const parsedNum = Number(exp);
      if (!Number.isNaN(parsedNum) && exp.trim() !== "") {
        expired = parsedNum > 1e12 ? parsedNum <= nowMs : parsedNum <= nowSec;
      } else {
        expired = exp <= nowIso;
      }
    }
    if (expired) {
      return { valid: false, error: "SESSION_EXPIRED" };
    }
  }

  return {
    valid: true,
    tokenHash,
    user: {
      id: session.user_id,
      email: session.email || null,
      name: session.name || null,
      role: session.role || "user",
    },
  };
}

export async function requireAuth(request, env) {
  const token = extractBearerToken(request);
  const result = await verifySessionToken(env, token);
  if (!result.valid) {
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ ok: false, error: result.error || "UNAUTHORIZED" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      ),
    };
  }
  return { ok: true, user: result.user, tokenHash: result.tokenHash };
}
