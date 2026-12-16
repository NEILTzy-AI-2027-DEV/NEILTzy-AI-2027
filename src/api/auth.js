
const SESSION_DAYS = 7;

function json(data, status = 200) {
  return Response.json(data, { status });
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function toHex(bytes) {
  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hashPassword(password, salt) {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: 310000,
      hash: "SHA-256"
    },
    key,
    256
  );

  return toHex(new Uint8Array(bits));
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );

  return toHex(new Uint8Array(digest));
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return difference === 0;
}

export async function handleAuth(request, env) {
  if (request.method !== "POST") {
    return json({ success: false, error: "Method not allowed" }, 405);
  }

  if (!env.DB) {
    return json({ success: false, error: "Database belum tersedia." }, 503);
  }

  try {
    const body = await request.json();
    const action = body.action;

    if (action === "register") {
      const email = normalizeEmail(body.email || "");
      const password = body.password || "";

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 254 ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
      ) {
        return json({
          success: false,
          error: "Email atau kata sandi tidak memenuhi ketentuan."
        }, 400);
      }

      const existing = await env.DB.prepare(
        "SELECT id FROM users WHERE email = ?"
      ).bind(email).first();

      if (existing) {
        return json({
          success: false,
          error: "Akun tidak dapat dibuat dengan data tersebut."
        }, 409);
      }

      const id = crypto.randomUUID();
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const passwordHash = await hashPassword(password, salt);

      await env.DB.prepare(`
        INSERT INTO users
          (id, email, password_hash, password_salt, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        id,
        email,
        passwordHash,
        toHex(salt),
        new Date().toISOString()
      ).run();

      return json({
        success: true,
        message: "Registrasi berhasil.",
        user: { id, email }
      }, 201);
    }

    if (action === "login") {
      const email = normalizeEmail(body.email || "");
      const password = body.password || "";

      if (
        !email ||
        typeof password !== "string" ||
        password.length > 128
      ) {
        return json({
          success: false,
          error: "Email atau kata sandi salah."
        }, 401);
      }

      const user = await env.DB.prepare(`
        SELECT id, email, password_hash, password_salt
        FROM users
        WHERE email = ?
      `).bind(email).first();

      if (!user) {
        return json({
          success: false,
          error: "Email atau kata sandi salah."
        }, 401);
      }

      const salt = new Uint8Array(
        user.password_salt.match(/.{2}/g).map(x => parseInt(x, 16))
      );

      const calculated = await hashPassword(password, salt);

      if (!safeEqual(calculated, user.password_hash)) {
        return json({
          success: false,
          error: "Email atau kata sandi salah."
        }, 401);
      }

      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = toHex(tokenBytes);
      const tokenHash = await hashToken(token);

      const sessionId = crypto.randomUUID();
      const expiresAt = new Date(
        Date.now() + SESSION_DAYS * 86400000
      ).toISOString();

      await env.DB.prepare(`
        INSERT INTO sessions
          (id, user_id, token_hash, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        sessionId,
        user.id,
        tokenHash,
        expiresAt,
        new Date().toISOString()
      ).run();

      return json({
        success: true,
        token,
        expiresAt,
        user: {
          id: user.id,
          email: user.email
        }
      });
    }

    return json({
      success: false,
      error: "Aksi autentikasi tidak dikenal."
    }, 400);

  } catch (error) {
    console.error("Authentication error:", error);

    return json({
      success: false,
      error: "Proses autentikasi gagal."
    }, 500);
  }
}
