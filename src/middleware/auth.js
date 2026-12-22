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
  if (!/^[a-f0-9]{64}$/i.test(rawToken.trim())) {
    return { valid: false, error: "INVALID_TOKEN" };
  }
  if (!env?.DB) {
    return { valid: false, error: "DB_NOT_BOUND" };
  }

  const tokenHash = await sha256Hex(rawToken.trim());
  const nowIso = new Date().toISOString();
  const nowSec = Math.floor(Date.now() / 1000);
  const nowMs = Date.now();

  const session = await env.DB.prepare(
    `SELECT s.id, s.user_id, s.expires_at, u.email, u.name, u.account_status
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

  // A session is valid only when its owning user exists and is explicitly active.
  // NULL/missing status must fail closed rather than silently granting access.
  if (session.account_status !== "active") {
    return { valid: false, error: "ACCOUNT_SUSPENDED" };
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
    userId: session.user_id,
    user: {
      id: session.user_id,
      email: session.email || null,
      name: session.name || null,
      account_status: session.account_status || "active",
    },
  };
}

function extractSessionCookieToken(request, cookieName = SESSION_COOKIE_NAME) {
  const cookieHeader = request?.headers?.get("Cookie") || "";
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (key === cookieName) {
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!val) return null;
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

export const SESSION_COOKIE_NAME = "neiltzy_session";

export function readSessionCookie(request, cookieName = SESSION_COOKIE_NAME) {
  return extractSessionCookieToken(request, cookieName);
}

export async function hashSessionToken(rawToken) {
  return sha256Hex(rawToken);
}

export async function authenticateRequest(request, env) {
  const cookieToken = readSessionCookie(request);
  const token = cookieToken && /^[a-f0-9]{64}$/i.test(cookieToken.trim())
    ? cookieToken.trim()
    : null;
  if (!token) {
    return {
      authenticated: false,
      response: new Response(
        JSON.stringify({ success: false, code: "UNAUTHORIZED", error: "UNAUTHORIZED" }),
        { status: 401, headers: { "Content-Type": "application/json; charset=utf-8" } }
      ),
    };
  }
  const result = await verifySessionToken(env, token);
  if (!result.valid) {
    const status = result.error === "ACCOUNT_SUSPENDED" ? 403 : 401;
    return {
      authenticated: false,
      response: new Response(
        JSON.stringify({
          success: false,
          ...(result.error === "ACCOUNT_SUSPENDED"
            ? { blocked: true, code: "ACCOUNT_SUSPENDED" }
            : { code: result.error || "UNAUTHORIZED" }),
          error: result.error === "ACCOUNT_SUSPENDED"
            ? "Akun ini sedang dibatasi. Hubungi tim NEILTzy AI untuk pemeriksaan."
            : result.error || "UNAUTHORIZED",
        }),
        {
          status,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      ),
    };
  }

  return {
    authenticated: true,
    userId: result.userId,
    user: result.user,
    tokenHash: result.tokenHash,
  };
}

export async function requireAuth(request, env) {
  const auth = await authenticateRequest(request, env);
  if (!auth.authenticated) {
    return {
      ok: false,
      response: auth.response,
    };
  }
  return {
    ok: true,
    userId: auth.userId,
    user: auth.user,
    tokenHash: auth.tokenHash,
  };
}
