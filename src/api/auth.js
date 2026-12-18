const SESSION_DAYS = 7;

function json(data, status = 200) {
  return Response.json(data, { status });
}
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}
function toHex(bytes) {
  return Array.from(bytes).map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, key, 256);
  return toHex(new Uint8Array(bits));
}
async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toHex(new Uint8Array(digest));
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
async function createSession(env, user) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86400000).toISOString();
  await env.DB.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).bind(crypto.randomUUID(), user.id, tokenHash, expiresAt, now.toISOString()).run();
  return { token, expiresAt, user: { id: user.id, name: user.name || "", email: user.email } };
}
async function verifyTurnstile(env, token, request) {
  if (!env.TURNSTILE_SECRET_KEY) return { ok: true, configured: false };
  if (!token) return { ok: false, configured: true };
  const form = new FormData();
  form.set("secret", env.TURNSTILE_SECRET_KEY);
  form.set("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.set("remoteip", ip);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const result = await response.json().catch(() => null);
  return { ok: Boolean(response.ok && result && result.success), configured: true };
}

export async function handleAuth(request, env) {
  if (request.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
  try {
    const body = await request.json();
    const action = body.action;

    if (action === "config") {
      return json({
        success: true,
        turnstileSiteKey: env.TURNSTILE_SITE_KEY || null,
        providers: { google: false, github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) }
      });
    }

    if (!env.DB) return json({ success: false, error: "Database belum tersedia." }, 503);

    if (action === "session") {
      const token = String(body.token || "");
      if (!/^[a-f0-9]{64}$/i.test(token)) return json({ success: false, error: "Sesi tidak valid." }, 401);
      const tokenHash = await hashToken(token);
      const now = new Date().toISOString();
      const user = await env.DB.prepare(`
        SELECT u.id, u.name, u.email
        FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1
      `).bind(tokenHash, now).first();
      if (!user) return json({ success: false, error: "Sesi tidak valid atau sudah kedaluwarsa." }, 401);
      return json({ success: true, user });
    }

    if (action === "register") {
      const name = String(body.name || "").trim();
      const email = normalizeEmail(body.email);
      const password = body.password;
      if (!name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
          typeof password !== "string" || password.length < 12 || password.length > 128 ||
          !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return json({ success: false, error: "Nama, email, atau password tidak memenuhi persyaratan." }, 400);
      }
      const captcha = await verifyTurnstile(env, body.turnstileToken, request);
      if (!captcha.ok) return json({ success: false, error: "Verifikasi CAPTCHA gagal. Silakan coba lagi." }, 400);
      const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
      if (existing) return json({ success: false, error: "Akun tidak dapat dibuat dengan data tersebut." }, 409);
      const id = crypto.randomUUID();
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const passwordHash = await hashPassword(password, salt);
      await env.DB.prepare(`
        INSERT INTO users (id, name, email, password_hash, password_salt, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(id, name, email, passwordHash, toHex(salt), new Date().toISOString()).run();
      const session = await createSession(env, { id, name, email });
      return json({ success: true, message: "Registrasi berhasil.", ...session }, 201);
    }

    if (action === "login") {
      const email = normalizeEmail(body.email);
      const password = body.password;
      if (!email || typeof password !== "string" || password.length > 128) {
        return json({ success: false, error: "Email atau kata sandi salah." }, 401);
      }
      const user = await env.DB.prepare(`
        SELECT id, name, email, password_hash, password_salt FROM users WHERE email = ?
      `).bind(email).first();
      if (!user) return json({ success: false, error: "Email atau kata sandi salah." }, 401);
      const salt = new Uint8Array(user.password_salt.match(/.{2}/g).map(x => parseInt(x, 16)));
      const calculated = await hashPassword(password, salt);
      if (!safeEqual(calculated, user.password_hash)) return json({ success: false, error: "Email atau kata sandi salah." }, 401);
      const session = await createSession(env, user);
      return json({ success: true, ...session });
    }

    return json({ success: false, error: "Aksi autentikasi tidak dikenal." }, 400);
  } catch (error) {
    console.error("Authentication error:", error);
    return json({ success: false, error: "Proses autentikasi gagal." }, 500);
  }
}
