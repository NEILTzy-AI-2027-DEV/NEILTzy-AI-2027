import { enforceRateLimit } from "../middleware/rate-limit.js";
import { authenticateRequest, hashSessionToken, readSessionCookie, SESSION_COOKIE_NAME } from "../middleware/auth.js";
import { createCaptchaChallenge, verifyCaptchaChallenge, consumeCaptchaPass } from "./captcha.js";
import { ensureAccountCard } from "./account-card.js";

const SESSION_DAYS = 7;
const APP_ORIGIN = "https://neiltzy-ai-2027.hafiiedwahyu.workers.dev";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_HEX_REGEX = /^[a-f0-9]{64}$/i;

// Static baseline plus an optional Worker variable for maintained domain additions.
// Existing accounts are never rejected by this registration-only disposable check.
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "10minutemail.com", "10minutemail.net", "tempmail.com", "temp-mail.org",
  "guerrillamail.com", "guerrillamail.net", "mailinator.com", "yopmail.com",
  "getnada.com", "trashmail.com", "dispostable.com", "maildrop.cc",
  "fakeinbox.com", "sharklasers.com", "grr.la", "throwawaymail.com",
  "tempail.com", "emailondeck.com", "mohmal.com", "minuteinbox.com",
  "burnermail.io", "tempr.email", "discard.email", "mailnesia.com"
]);

/* ============================================================================
 * Helpers: Response, Encoding, Crypto & Session
 * ========================================================================== */

function json(data, status = 200) {
  return Response.json(data, { status });
}

function clearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

function setSessionCookie(token) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function parseDeveloperEmails(env) {
  return String(env.DEVELOPER_EMAILS || "")
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean);
}

function toHex(bytes) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function randomBase64Url(size = 32) {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(size)));
}

function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(value)));
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let difference = 0;
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

function cookieValue(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  const item = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
}

function oauthRedirect(origin, key, value) {
  const url = new URL("/", origin);
  if (key && value) url.hash = new URLSearchParams({ [key]: value }).toString();

  // Response.redirect() menghasilkan headers yang immutable di Workers.
  // Gunakan Response biasa agar callback dapat menambahkan Set-Cookie
  // dan Cache-Control sebelum respons dikirim.
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Cache-Control": "no-store"
    }
  });
}

function blockedAccountResponse() {
  return json({
    success: false,
    blocked: true,
    code: "ACCOUNT_SUSPENDED",
    error: "Akun ini sedang dibatasi. Hubungi tim NEILTzy AI untuk pemeriksaan."
  }, 403);
}

export function isDisposableEmail(email, env = {}) {
  const domain = normalizeEmail(email).split("@")[1] || "";
  if (!domain) return false;
  const configured = String(env.DISPOSABLE_EMAIL_DOMAINS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return DISPOSABLE_EMAIL_DOMAINS.has(domain) || configured.includes(domain);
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
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toHex(new Uint8Array(digest));
}

function noStore(response) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

function passwordResetRequestResponse() {
  return noStore(json({
    success: true,
    message: "Jika alamat email terdaftar, instruksi untuk mengatur ulang password akan dikirim."
  }));
}

function validNewPassword(password) {
  return typeof password === "string" &&
    password.length >= 8 &&
    password.length <= 128 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password) &&
    !/\s/.test(password);
}

async function sendPasswordResetEmail(env, email, resetUrl) {
  if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM) return false;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      from: env.AUTH_EMAIL_FROM,
      to: [email],
      subject: "Atur ulang password NEILTzy AI",
      text: "Kami menerima permintaan untuk mengatur ulang password akun NEILTzy AI. Buka tautan berikut dalam 30 menit: " + resetUrl + "\n\nJika Anda tidak meminta perubahan ini, abaikan email ini.",
      html: '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><h2>Reset password NEILTzy AI</h2><p>Kami menerima permintaan untuk mengatur ulang password akun Anda.</p><p><a href="' + resetUrl + '">Atur ulang password</a></p><p>Tautan berlaku selama 30 menit dan hanya dapat digunakan sekali.</p><p>Jika Anda tidak meminta perubahan ini, abaikan email ini.</p></div>'
    })
  });
  if (!response.ok) {
    console.error("Password reset email delivery failed:", { status: response.status });
    return false;
  }
  return true;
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

  return {
    token,
    expiresAt,
    user: { id: user.id, name: user.name || "", email: user.email }
  };
}

async function saveOAuthIdentityProfile(env, {
  provider, providerSubject, userId, username, displayName, avatarUrl, verifiedEmail, verifiedAt
}) {
  await env.DB.prepare(`
    INSERT INTO user_identity_profiles (
      provider, provider_subject, user_id, provider_username, provider_display_name,
      provider_avatar_url, email_verified, email_verified_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(provider, provider_subject) DO UPDATE SET
      provider_username = COALESCE(excluded.provider_username, user_identity_profiles.provider_username),
      provider_display_name = COALESCE(excluded.provider_display_name, user_identity_profiles.provider_display_name),
      provider_avatar_url = COALESCE(excluded.provider_avatar_url, user_identity_profiles.provider_avatar_url),
      email_verified = MAX(user_identity_profiles.email_verified, excluded.email_verified),
      email_verified_at = COALESCE(user_identity_profiles.email_verified_at, excluded.email_verified_at),
      updated_at = excluded.updated_at
  `).bind(
    provider, providerSubject, userId, username, displayName, avatarUrl,
    verifiedEmail ? 1 : 0, verifiedAt, new Date().toISOString()
  ).run();
}

export async function findOrCreateOAuthUser(env, {
  email, name, provider, providerSubject, providerUsername, providerDisplayName, providerAvatarUrl, emailVerified
}) {
  const normalized = normalizeEmail(email);
  const identityProvider = String(provider || "");
  const subject = String(providerSubject || "");
  const username = String(providerUsername || "").trim().slice(0, 100) || null;
  const displayName = String(providerDisplayName || name || "").trim().slice(0, 80) || null;
  let avatarUrl = null;
  try {
    const parsedAvatar = new URL(String(providerAvatarUrl || ""));
    if (parsedAvatar.protocol === "https:" && parsedAvatar.href.length <= 2048) avatarUrl = parsedAvatar.href;
  } catch (_) {}
  const verifiedEmail = emailVerified === true;
  const verifiedAt = verifiedEmail ? new Date().toISOString() : null;
  if (!normalized || normalized.length > 254 || !EMAIL_REGEX.test(normalized) || !["google", "github", "supabase-google"].includes(identityProvider) || !subject || subject.length > 255) throw new Error("Verified provider identity is incomplete.");
  const linked = await env.DB.prepare("SELECT u.id, u.name, u.email, u.account_status FROM user_identities i JOIN users u ON u.id = i.user_id WHERE i.provider = ? AND i.provider_subject = ? LIMIT 1").bind(identityProvider, subject).first();
  if (linked) {
    if (linked.account_status !== "active") return { blocked: true, user: null };
    await env.DB.prepare("UPDATE user_identities SET provider_email = ? WHERE provider = ? AND provider_subject = ?").bind(normalized, identityProvider, subject).run();
    await saveOAuthIdentityProfile(env, {
      provider: identityProvider, providerSubject: subject, userId: linked.id,
      username, displayName, avatarUrl, verifiedEmail, verifiedAt
    });
    return { blocked: false, user: linked };
  }
  let user = await env.DB.prepare("SELECT id, name, email, account_status FROM users WHERE email = ? LIMIT 1").bind(normalized).first();
  if (user && user.account_status !== "active") return { blocked: true, user: null };
  if (!user) {
    const id = crypto.randomUUID(), salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordHash = await hashPassword(toHex(crypto.getRandomValues(new Uint8Array(32))), salt);
    const displayName = String(name || normalized.split("@")[0] || "User").trim().slice(0, 80);
    try {
      await env.DB.prepare("INSERT INTO users (id, name, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, displayName, normalized, passwordHash, toHex(salt), new Date().toISOString()).run();
      user = { id, name: displayName, email: normalized, account_status: "active" };
    } catch (error) {
      user = await env.DB.prepare("SELECT id, name, email, account_status FROM users WHERE email = ? LIMIT 1").bind(normalized).first();
      if (!user) throw error;
      if (user.account_status !== "active") return { blocked: true, user: null };
    }
  }
  await env.DB.prepare("INSERT OR IGNORE INTO user_identities (provider, provider_subject, user_id, provider_email, created_at) VALUES (?, ?, ?, ?, ?)").bind(identityProvider, subject, user.id, normalized, new Date().toISOString()).run();
  const confirmed = await env.DB.prepare("SELECT user_id FROM user_identities WHERE provider = ? AND provider_subject = ? LIMIT 1").bind(identityProvider, subject).first();
  if (!confirmed || confirmed.user_id !== user.id) throw new Error("Provider identity is already linked to a different account.");
  await saveOAuthIdentityProfile(env, {
    provider: identityProvider, providerSubject: subject, userId: user.id,
    username, displayName, avatarUrl, verifiedEmail, verifiedAt
  });
  return { blocked: false, user };
}

/* ============================================================================
 * Identity Token Verification (Google OIDC & Supabase Fallback)
 * ========================================================================== */

export async function verifySupabaseAccessToken(env, accessToken) {
  if (
    !env.SUPABASE_URL ||
    !env.SUPABASE_PUBLISHABLE_KEY ||
    typeof accessToken !== "string" ||
    accessToken.length < 20 ||
    accessToken.length > 8192
  ) {
    return null;
  }

  const baseUrl = String(env.SUPABASE_URL).replace(/\/+$/, "");
  let response;
  try {
    response = await fetch(baseUrl + "/auth/v1/user", {
      method: "GET",
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + accessToken,
        Accept: "application/json"
      }
    });
  } catch (error) {
    console.error("Supabase identity request failed:", error);
    return null;
  }

  if (!response.ok) return null;
  const identity = await response.json().catch(() => null);
  const email = normalizeEmail(identity && identity.email);
  if (
    !identity ||
    !identity.id ||
    !(identity.email_confirmed_at || identity.confirmed_at) ||
    !email ||
    email.length > 254 ||
    !EMAIL_REGEX.test(email)
  ) {
    return null;
  }

  const identities = Array.isArray(identity.identities) ? identity.identities : [];
  const isGoogleProvider =
    identity.app_metadata?.provider === "google" ||
    identities.some((item) => item && item.provider === "google");
  if (!isGoogleProvider) return null;

  const metadata = identity.user_metadata || {};
  const name = String(
    metadata.full_name || metadata.name || metadata.display_name || email.split("@")[0]
  )
    .trim()
    .slice(0, 80);

  return { id: String(identity.id), email, name };
}

export async function verifyGoogleIdToken(env, idToken, expectedNonce) {
  try {
    if (!env.GOOGLE_CLIENT_ID || typeof idToken !== "string" || idToken.length > 8192) {
      return null;
    }

    const parts = idToken.split(".");
    if (parts.length !== 3) return null;

    const header = decodeJwtPart(parts[0]);
    const claims = decodeJwtPart(parts[1]);

    if (header.alg !== "RS256" || !header.kid) return null;
    if (!["https://accounts.google.com", "accounts.google.com"].includes(claims.iss)) return null;
    if (claims.aud !== env.GOOGLE_CLIENT_ID || (claims.azp && claims.azp !== env.GOOGLE_CLIENT_ID)) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (
      !Number.isFinite(claims.exp) ||
      claims.exp <= now ||
      !Number.isFinite(claims.iat) ||
      claims.iat > now + 60
    ) {
      return null;
    }

    if (
      typeof claims.nonce !== "string" ||
      !safeEqual(claims.nonce, expectedNonce) ||
      claims.email_verified !== true
    ) {
      return null;
    }

    const email = normalizeEmail(claims.email);
    if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) return null;
    if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 255) return null;

    const keyResponse = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
      headers: { Accept: "application/json" }
    });
    if (!keyResponse.ok) return null;

    const keySet = await keyResponse.json();
    const jwk = Array.isArray(keySet.keys)
      ? keySet.keys.find((key) => key.kid === header.kid && key.kty === "RSA" && key.use === "sig")
      : null;
    if (!jwk) return null;

    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signingInput = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      base64UrlDecode(parts[2]),
      signingInput
    );
    if (!valid) return null;

    return {
      id: claims.sub,
      email,
      name: String(claims.name || claims.given_name || email.split("@")[0]).trim().slice(0, 80),
      picture: String(claims.picture || "").slice(0, 2048) || null
    };
  } catch (error) {
    console.error("Google ID token verification failed:", error);
    return null;
  }
}

/* ============================================================================
 * OAuth Providers (Google & GitHub)
 * ========================================================================== */

async function handleGoogleOAuth(request, env) {
  const url = new URL(request.url);
  const callbackUrl = url.origin + "/api/auth/google/callback";
  const missing = [
    !env.GOOGLE_CLIENT_ID ? "GOOGLE_CLIENT_ID" : null,
    !env.GOOGLE_CLIENT_SECRET ? "GOOGLE_CLIENT_SECRET" : null
  ].filter(Boolean);

  if (missing.length) {
    return json({
      success: false,
      error: "Konfigurasi Google OAuth belum tersedia: " + missing.join(", ") + ".",
      missing
    }, 503);
  }

  if (url.pathname === "/api/auth/google" && request.method === "GET") {
    const state = randomBase64Url();
    const nonce = randomBase64Url();
    const verifier = randomBase64Url(48);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const challenge = base64UrlEncode(new Uint8Array(digest));
    const cookieData = base64UrlEncode(
      new TextEncoder().encode(JSON.stringify({ state, nonce, verifier }))
    );

    const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    authorize.searchParams.set("redirect_uri", callbackUrl);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("scope", "openid email profile");
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("nonce", nonce);
    authorize.searchParams.set("code_challenge", challenge);
    authorize.searchParams.set("code_challenge_method", "S256");
    authorize.searchParams.set("prompt", "select_account");

    return new Response(null, {
      status: 302,
      headers: {
        Location: authorize.toString(),
        "Set-Cookie":
          "nt_google_oauth=" +
          cookieData +
          "; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/google; Max-Age=600",
        "Cache-Control": "no-store"
      }
    });
  }

  if (url.pathname === "/api/auth/google/callback" && request.method === "GET") {
    const clearCookie =
      "nt_google_oauth=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/google; Max-Age=0";
    const finishError = (message) => {
      const response = oauthRedirect(url.origin, "google_error", message);
      response.headers.append("Set-Cookie", clearCookie);
      response.headers.set("Cache-Control", "no-store");
      return response;
    };

    let saved = null;
    try {
      const raw = cookieValue(request, "nt_google_oauth");
      saved = raw ? JSON.parse(new TextDecoder().decode(base64UrlDecode(raw))) : null;
    } catch (_) {}

    const returnedState = url.searchParams.get("state") || "";
    if (
      !saved ||
      !saved.state ||
      !saved.nonce ||
      !saved.verifier ||
      !returnedState ||
      !safeEqual(returnedState, saved.state)
    ) {
      return finishError("Verifikasi keamanan Google tidak cocok. Silakan mulai login kembali.");
    }

    if (url.searchParams.get("error")) {
      return finishError("Google membatalkan proses masuk. Silakan coba lagi.");
    }

    const code = url.searchParams.get("code");
    if (!code || code.length > 2048) {
      return finishError("Kode otorisasi Google tidak tersedia.");
    }

    let failureStage = "authorization-code-exchange";
    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json"
        },
        body: new URLSearchParams({
          code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
          code_verifier: saved.verifier
        })
      });
      const tokenData = await tokenResponse.json().catch(() => null);
      if (!tokenResponse.ok || !tokenData || !tokenData.id_token) {
        return finishError("Google tidak memberikan token identitas yang valid.");
      }

      failureStage = "identity-verification";
      const identity = await verifyGoogleIdToken(env, tokenData.id_token, saved.nonce);
      if (!identity) {
        return finishError("Identitas Google tidak lolos pemeriksaan keamanan.");
      }

      if (!env.DB) {
        return finishError("Database akun NEILTzy AI belum tersedia.");
      }

      failureStage = "database-user-lookup-or-creation";
      const account = await findOrCreateOAuthUser(env, {
        ...identity,
        provider: "google",
        providerSubject: identity.id,
        providerDisplayName: identity.name,
        providerAvatarUrl: identity.picture,
        emailVerified: true
      });
      if (account.blocked) {
        return finishError(
          "Akun ini sedang dibatasi. Hubungi tim NEILTzy AI untuk pemeriksaan."
        );
      }

      failureStage = "session-creation";
      const session = await createSession(env, account.user);

      failureStage = "success-redirect";
      const response = oauthRedirect(url.origin);
      response.headers.append("Set-Cookie", setSessionCookie(session.token));
      response.headers.append("Set-Cookie", clearCookie);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      console.error("Google OAuth callback failed:", {
        stage: failureStage,
        errorName: error && error.name ? String(error.name).slice(0, 80) : "UnknownError",
        errorMessage: error && error.message ? String(error.message).slice(0, 240) : "No error message"
      });
      return finishError("Login Google gagal diproses. Silakan coba lagi.");
    }
  }

  return json({ success: false, error: "Endpoint Google OAuth tidak ditemukan." }, 404);
}

async function handleGithubOAuth(request, env) {
  const url = new URL(request.url);
  const callbackUrl = env.GITHUB_REDIRECT_URI || `${url.origin}/api/auth/github/callback`;
  const missingGithubConfig = [
    !env.GITHUB_CLIENT_ID ? "GITHUB_CLIENT_ID" : null,
    !env.GITHUB_CLIENT_SECRET ? "GITHUB_CLIENT_SECRET" : null
  ].filter(Boolean);

  if (missingGithubConfig.length) {
    return new Response(
      JSON.stringify({
        success: false,
        error: `Konfigurasi OAuth belum terbaca oleh Worker Production: ${missingGithubConfig.join(", ")}.`,
        missing: missingGithubConfig
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        }
      }
    );
  }

  if (url.pathname === "/api/auth/github" && request.method === "GET") {
    const state = toHex(crypto.getRandomValues(new Uint8Array(32)));
    const authorize = new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
    authorize.searchParams.set("redirect_uri", callbackUrl);
    authorize.searchParams.set("scope", "read:user user:email");
    authorize.searchParams.set("state", state);

    return new Response(null, {
      status: 302,
      headers: {
        Location: authorize.toString(),
        "Set-Cookie": `nt_github_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/github; Max-Age=600`,
        "Cache-Control": "no-store"
      }
    });
  }

  if (url.pathname === "/api/auth/github/callback" && request.method === "GET") {
    const state = url.searchParams.get("state") || "";
    const savedState = cookieValue(request, "nt_github_state");
    const clearCookie =
      "nt_github_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/github; Max-Age=0";
    const finishError = (message) => {
      const response = oauthRedirect(url.origin, "github_error", message);
      response.headers.append("Set-Cookie", clearCookie);
      response.headers.set("Cache-Control", "no-store");
      return response;
    };

    if (!state || !savedState || !safeEqual(state, savedState)) {
      return finishError("Verifikasi GitHub tidak valid. Coba masuk lagi.");
    }

    const code = url.searchParams.get("code");
    if (!code) {
      return finishError("GitHub membatalkan proses masuk.");
    }

    try {
      const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: callbackUrl
        })
      });
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok || !tokenData.access_token) {
        return finishError("GitHub tidak memberikan akses. Periksa konfigurasi OAuth.");
      }

      const headers = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      };
      const profileResponse = await fetch("https://api.github.com/user", { headers });
      if (!profileResponse.ok) {
        return finishError("Profil GitHub tidak dapat dibaca.");
      }
      const profile = await profileResponse.json();

      const emailResponse = await fetch("https://api.github.com/user/emails", { headers });
      if (!emailResponse.ok) {
        return finishError("Email GitHub tidak dapat diverifikasi.");
      }
      const emails = await emailResponse.json();
      const verifiedEmail = Array.isArray(emails)
        ? (emails.find((item) => item.primary && item.verified)?.email ||
            emails.find((item) => item.verified)?.email)
        : null;
      const email = normalizeEmail(verifiedEmail);
      if (!email || !EMAIL_REGEX.test(email)) {
        return finishError("Akun GitHub harus memiliki email terverifikasi.");
      }

      if (!env.DB) {
        return finishError("Database autentikasi belum tersedia.");
      }

      const fallbackName = String(profile.name || profile.login || "GitHub User")
        .trim()
        .slice(0, 80);
      if (!Number.isSafeInteger(profile.id) || profile.id <= 0) return finishError("ID akun GitHub tidak valid.");
      const account = await findOrCreateOAuthUser(env, {
        email,
        name: fallbackName,
        provider: "github",
        providerSubject: String(profile.id),
        providerUsername: profile.login,
        providerDisplayName: fallbackName,
        providerAvatarUrl: profile.avatar_url,
        emailVerified: true
      });
      if (account.blocked) {
        return finishError(
          "Akun ini sedang dibatasi. Hubungi tim NEILTzy AI untuk pemeriksaan."
        );
      }

      const session = await createSession(env, account.user);
      const response = oauthRedirect(url.origin);
      response.headers.append("Set-Cookie", setSessionCookie(session.token));
      response.headers.append("Set-Cookie", clearCookie);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      console.error("GitHub OAuth error:", error);
      return finishError("Login GitHub gagal. Silakan coba lagi.");
    }
  }

  return json({ success: false, error: "Endpoint GitHub OAuth tidak ditemukan." }, 404);
}

/* ============================================================================
 * Main Auth Action Dispatcher
 * ========================================================================== */

export async function handleAuth(request, env) {
  const requestUrl = new URL(request.url);
  const rateLimitIp = request.headers.get("CF-Connecting-IP") || "unknown";

  if (
    requestUrl.pathname === "/api/auth/google" ||
    requestUrl.pathname === "/api/auth/google/callback"
  ) {
    const limited = await enforceRateLimit(env, "AUTH_RATE_LIMITER", "oauth:google:" + rateLimitIp);
    if (limited) return limited;
    return handleGoogleOAuth(request, env);
  }

  if (
    requestUrl.pathname === "/api/auth/github" ||
    requestUrl.pathname === "/api/auth/github/callback"
  ) {
    const limited = await enforceRateLimit(env, "AUTH_RATE_LIMITER", "oauth:github:" + rateLimitIp);
    if (limited) return limited;
    return handleGithubOAuth(request, env);
  }

  if (request.method !== "POST") {
    return json({ success: false, error: "Method not allowed" }, 405);
  }

  try {
    const body = await request.json();
    const action = String(body.action || "unknown");

    // Logout must remain available even when rate-limit services are unavailable
    // or the caller has exhausted an unrelated authentication request budget.
    if (action !== "logout") {
      const requestGuard = await enforceRateLimit(
        env,
        "ACCOUNT_API_RATE_LIMITER",
        "auth:request:" + rateLimitIp
      );
      if (requestGuard) return requestGuard;

      const rateLimitResponse = await enforceRateLimit(
        env,
        "AUTH_RATE_LIMITER",
        "auth:" + action + ":" + rateLimitIp
      );
      if (rateLimitResponse) return rateLimitResponse;
    }

    if (action === "config") {
      return json({
        success: true,
        appOrigin: APP_ORIGIN,
        captcha: "neiltzy-internal-v1",
        providers: {
          google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
          googleDirect: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
          googleFallback: false,
          github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
        },
        passwordResetAvailable: Boolean(env.RESEND_API_KEY && env.AUTH_EMAIL_FROM),
        supabaseUrl: env.SUPABASE_URL || null,
        supabasePublishableKey: env.SUPABASE_PUBLISHABLE_KEY || null
      });
    }

    if (action === "captcha_challenge") {
      const challenge = await createCaptchaChallenge(env, body.email);
      if (!challenge) {
        return json({
          success: false,
          code: "CAPTCHA_UNAVAILABLE",
          error: "CAPTCHA internal belum tersedia. Coba lagi nanti."
        }, 503);
      }
      return json({ success: true, ...challenge });
    }

    if (action === "captcha_verify") {
      const result = await verifyCaptchaChallenge(env, body.challengeId, body.answer, body.email);
      if (!result) {
        return json({
          success: false,
          code: "CAPTCHA_FAILED",
          error: "Jawaban CAPTCHA salah, kedaluwarsa, atau sudah digunakan. Buat tantangan baru."
        }, 400);
      }
      return json({ success: true, captchaPassToken: result.passToken });
    }

    if (action === "supabase_verify") {
      const identity = await verifySupabaseAccessToken(env, body.accessToken);
      if (!identity) {
        return json({
          success: false,
          error: "Identitas Google cadangan tidak valid atau email belum terverifikasi."
        }, 401);
      }
      return json({
        success: true,
        identity: { id: identity.id, email: identity.email, name: identity.name }
      });
    }

    if (action === "logout") {
      const token = String(readSessionCookie(request) || "");

      // A missing or malformed cookie is already unauthenticated. Clear any
      // stale browser cookie and make logout safely repeatable.
      if (!TOKEN_HEX_REGEX.test(token)) {
        const response = json({ success: true, message: "Sesi lokal telah diakhiri." });
        response.headers.append("Set-Cookie", clearSessionCookie());
        response.headers.set("Cache-Control", "no-store");
        return response;
      }

      if (!env.DB) {
        return json({ success: false, error: "Database belum tersedia untuk mencabut sesi." }, 503);
      }

      const tokenHash = await hashToken(token);
      await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
      const response = json({ success: true, message: "Sesi berhasil diakhiri." });
      response.headers.append("Set-Cookie", clearSessionCookie());
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    if (!env.DB) {
      return json({ success: false, error: "Database belum tersedia." }, 503);
    }

    if (action === "account_card") {
      const authentication = await authenticateRequest(request, env);
      if (!authentication.authenticated) return authentication.response;
      const issuedCard = await ensureAccountCard(env, authentication.user);
      // Keep the issuance fingerprint internal; it is not part of the dashboard card payload.
      const card = {
        accountId: issuedCard.accountId,
        serial: issuedCard.serial,
        issuedAt: issuedCard.issuedAt,
        status: issuedCard.status,
        name: issuedCard.name,
        email: issuedCard.email
      };
      const response = json({ success: true, card });
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }

    if (action === "supabase_exchange") {
      const identity = await verifySupabaseAccessToken(env, body.accessToken);
      if (!identity) {
        return json({
          success: false,
          error: "Identitas Google cadangan tidak valid atau email belum terverifikasi."
        }, 401);
      }
      const account = await findOrCreateOAuthUser(env, { ...identity, provider: "supabase-google", providerSubject: identity.id });
      if (account.blocked) return blockedAccountResponse();

      const session = await createSession(env, account.user);
      const developerEmails = parseDeveloperEmails(env);
      const isDeveloper = developerEmails.includes(normalizeEmail(account.user.email));
      return json({
        success: true,
        ...session,
        isDeveloper,
        role: isDeveloper ? "developer" : "user"
      });
    }

    if (action === "password_reset_request") {
      if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM) {
        return noStore(json({
          success: false,
          code: "PASSWORD_RESET_EMAIL_UNAVAILABLE",
          error: "Layanan email reset belum dikonfigurasi. Hubungi administrator NEILTzy AI."
        }, 503));
      }
      const email = normalizeEmail(body.email);
      if (email && email.length <= 254 && EMAIL_REGEX.test(email)) {
        const emailKey = await hashToken(email);
        const emailLimit = await enforceRateLimit(
          env,
          "AUTH_RATE_LIMITER",
          "reset:" + emailKey.slice(0, 48)
        );
        if (!emailLimit) {
          const user = await env.DB.prepare(
            "SELECT id FROM users WHERE email = ? LIMIT 1"
          ).bind(email).first();
          if (user) {
            const token = randomBase64Url(32);
            const tokenHash = await hashToken(token);
            const now = new Date();
            const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
            await env.DB.prepare(
              "DELETE FROM password_reset_tokens WHERE user_id = ?"
            ).bind(user.id).run();
            await env.DB.prepare(`
              INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
              VALUES (?, ?, ?, ?, ?)
            `).bind(
              crypto.randomUUID(),
              user.id,
              tokenHash,
              expiresAt,
              now.toISOString()
            ).run();
            const resetUrl = new URL("/", request.url);
            resetUrl.searchParams.set("reset_token", token);
            try {
              await sendPasswordResetEmail(env, email, resetUrl.toString());
            } catch (error) {
              console.error("Password reset email delivery failed:", {
                errorName: error && error.name ? String(error.name).slice(0, 80) : "UnknownError"
              });
            }
          }
        }
      }
      return passwordResetRequestResponse();
    }

    if (action === "password_reset_complete") {
      const token = String(body.token || "");
      const password = body.password;
      if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !validNewPassword(password)) {
        return noStore(json({
          success: false,
          code: "INVALID_RESET_REQUEST",
          error: "Tautan reset tidak valid atau password baru belum memenuhi persyaratan."
        }, 400));
      }

      const now = new Date().toISOString();
      const tokenHash = await hashToken(token);
      const claimed = await env.DB.prepare(`
        UPDATE password_reset_tokens
        SET used_at = ?
        WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
        RETURNING user_id
      `).bind(now, tokenHash, now).first();

      if (!claimed || !claimed.user_id) {
        return noStore(json({
          success: false,
          code: "RESET_TOKEN_INVALID_OR_EXPIRED",
          error: "Tautan reset tidak valid, sudah digunakan, atau telah kedaluwarsa. Minta tautan baru."
        }, 400));
      }

      const salt = crypto.getRandomValues(new Uint8Array(16));
      const passwordHash = await hashPassword(password, salt);
      await env.DB.prepare(
        "UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?"
      ).bind(passwordHash, toHex(salt), claimed.user_id).run();
      await env.DB.prepare(
        "DELETE FROM sessions WHERE user_id = ?"
      ).bind(claimed.user_id).run();
      await env.DB.prepare(`
        INSERT INTO account_security_events (id, actor_user_id, target_user_id, event_type, details, created_at)
        VALUES (?, NULL, ?, 'password_reset_completed', 'Password changed through verified email reset.', ?)
      `).bind(crypto.randomUUID(), claimed.user_id, now).run();

      return noStore(json({
        success: true,
        message: "Password berhasil diperbarui. Silakan masuk menggunakan password baru."
      }));
    }

    if (action === "developer_account_directory") {
      const authentication = await authenticateRequest(request, env);
      if (!authentication.authenticated) return authentication.response;
      const developerEmails = parseDeveloperEmails(env);
      if (!developerEmails.includes(normalizeEmail(authentication.user.email))) {
        return noStore(json({ success: false, error: "Akses developer diperlukan." }, 403));
      }
      const requestedLimit = Number(body.limit);
      const limit = Number.isInteger(requestedLimit)
        ? Math.min(Math.max(requestedLimit, 1), 100)
        : 50;
      const result = await env.DB.prepare(`
        SELECT
          u.id,
          u.name,
          u.email,
          u.created_at,
          u.account_status,
          (SELECT MAX(s.created_at) FROM sessions s WHERE s.user_id = u.id) AS last_session_created_at,
          (SELECT GROUP_CONCAT(i.provider, ',') FROM user_identities i WHERE i.user_id = u.id) AS identity_providers
        FROM users u
        ORDER BY u.created_at DESC
        LIMIT ?
      `).bind(limit).all();
      const accounts = (result.results || []).map((user) => ({
        id: user.id,
        name: user.name || "",
        email: user.email,
        createdAt: user.created_at,
        status: user.account_status || "active",
        lastSessionCreatedAt: user.last_session_created_at || null,
        identityProviders: user.identity_providers
          ? String(user.identity_providers).split(",").filter(Boolean)
          : ["email"]
      }));
      return noStore(json({ success: true, accounts }));
    }

    if (action === "admin_set_account_status") {
      const authentication = await authenticateRequest(request, env);
      if (!authentication.authenticated) return authentication.response;
      const actor = { id: authentication.userId, email: authentication.user.email };
      const now = new Date().toISOString();
      const targetEmail = normalizeEmail(body.email);
      const nextStatus = String(body.status || "");
      const reason = String(body.reason || "").trim().slice(0, 200);

      if (
        !EMAIL_REGEX.test(targetEmail) ||
        !["active", "suspended"].includes(nextStatus)
      ) {
        return json({ success: false, error: "Permintaan pengelolaan akun tidak valid." }, 400);
      }

      const developerEmails = parseDeveloperEmails(env);
      if (!actor || !developerEmails.includes(normalizeEmail(actor.email))) {
        return json({ success: false, error: "Akses developer diperlukan." }, 403);
      }

      const target = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
        .bind(targetEmail)
        .first();
      if (!target) {
        return json({ success: false, error: "Akun tujuan tidak ditemukan." }, 404);
      }

      await env.DB.prepare("UPDATE users SET account_status = ?, status_reason = ? WHERE id = ?")
        .bind(
          nextStatus,
          nextStatus === "suspended" ? reason || "Dibatasi oleh developer." : null,
          target.id
        )
        .run();

      if (nextStatus === "suspended") {
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id).run();
      }

      await env.DB.prepare(`
        INSERT INTO account_security_events (id, actor_user_id, target_user_id, event_type, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(
        crypto.randomUUID(),
        actor.id,
        target.id,
        nextStatus === "suspended" ? "account_suspended" : "account_reactivated",
        reason || null,
        now
      ).run();

      return json({
        success: true,
        message:
          nextStatus === "suspended"
            ? "Akun ditangguhkan dan seluruh sesi dicabut."
            : "Akun diaktifkan kembali."
      });
    }

    if (action === "session" || action === "heartbeat") {
      const cookieToken = readSessionCookie(request);
      const token = String(cookieToken || "");
      if (!TOKEN_HEX_REGEX.test(token)) {
        return json({ success: false, error: "Sesi tidak valid." }, 401);
      }

      const tokenHash = await hashToken(token);
      const now = new Date().toISOString();
      const identityMetadataSelect = action === "session"
        ? `COALESCE((
            SELECT json_group_array(json_object(
              'provider', i.provider,
              'email', i.provider_email,
              'emailVerified', COALESCE(p.email_verified, 0),
              'username', p.provider_username,
              'displayName', p.provider_display_name,
              'avatarUrl', p.provider_avatar_url
            ))
            FROM user_identities i
            LEFT JOIN user_identity_profiles p
              ON p.provider = i.provider AND p.provider_subject = i.provider_subject
            WHERE i.user_id = u.id
          ), '[]') AS identities_json`
        : "'[]' AS identities_json";
      const user = await env.DB.prepare(`
        SELECT u.id, u.name, u.email, u.account_status, s.id AS session_id,
          ${identityMetadataSelect}
        FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1
      `).bind(tokenHash, now).first();

      if (!user) {
        return json({ success: false, error: "Sesi tidak valid atau sudah kedaluwarsa." }, 401);
      }
      if (user.account_status !== "active") {
        return blockedAccountResponse();
      }

      const sessionId = user.session_id || user.sessionId;
      const publicUser = { id: user.id || user.user_id, name: user.name, email: user.email };
      let identities = [];
      try {
        const parsedIdentities = JSON.parse(user.identities_json || "[]");
        if (Array.isArray(parsedIdentities)) {
          identities = parsedIdentities.map((identity) => ({
            provider: String(identity.provider || ""),
            email: String(identity.email || ""),
            emailVerified: identity.emailVerified === true || identity.emailVerified === 1,
            username: String(identity.username || ""),
            displayName: String(identity.displayName || ""),
            avatarUrl: String(identity.avatarUrl || "")
          })).filter((identity) => ["google", "github", "supabase-google"].includes(identity.provider));
        }
      } catch (_) {
        identities = [];
      }

      await env.DB.prepare(`
        INSERT OR REPLACE INTO session_activity (session_id, last_seen_at)
        VALUES (?, ?)
      `).bind(sessionId, now).run();

      const developerEmails = parseDeveloperEmails(env);
      const isDeveloper = developerEmails.includes(normalizeEmail(user.email));
      const response = json({
        success: true,
        status: "authenticated",
        online: true,
        lastSeenAt: now,
        user: publicUser,
        identities,
        isDeveloper,
        role: isDeveloper ? "developer" : "user"
      });
      const cookieVal = TOKEN_HEX_REGEX.test(token)
        ? token
        : (typeof cookieToken === "string" && TOKEN_HEX_REGEX.test(cookieToken) ? cookieToken : "");
      response.headers.append("Set-Cookie", `neiltzy_session=${encodeURIComponent(cookieVal)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    if (action === "register") {
      const name = String(body.name || "").trim();
      const email = normalizeEmail(body.email);
      const password = body.password;

      if (!name || name.length > 80) {
        return json({
          success: false,
          code: "INVALID_NAME",
          error: "Nama wajib diisi dan maksimal 80 karakter."
        }, 400);
      }
      if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
        return json({
          success: false,
          code: "INVALID_EMAIL",
          error: "Format email tidak valid. Periksa kembali alamat email yang kamu masukkan."
        }, 400);
      }
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128 ||
        !/[a-z]/.test(password) ||
        !/[A-Z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/[^A-Za-z0-9\s]/.test(password) ||
        /\s/.test(password)
      ) {
        return json({
          success: false,
          code: "INVALID_PASSWORD",
          error: "Password belum memenuhi seluruh persyaratan keamanan."
        }, 400);
      }
      if (isDisposableEmail(email, env)) {
        return json({
          success: false,
          blocked: true,
          code: "DISPOSABLE_EMAIL",
          error: "Alamat email sementara atau disposable tidak diizinkan. Gunakan email pribadi yang dapat kamu akses."
        }, 400);
      }

      const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
        .bind(email)
        .first();
      if (existing) {
        return json({
          success: false,
          code: "EMAIL_ALREADY_REGISTERED",
          error: "Email ini sudah terdaftar. Silakan masuk melalui menu Sign In."
        }, 409);
      }

      const captchaValid = await consumeCaptchaPass(env, body.captchaPassToken, email);
      if (!captchaValid) {
        return json({
          success: false,
          code: "CAPTCHA_FAILED",
          error: "Selesaikan CAPTCHA NEILTzy AI terlebih dahulu. Verifikasi hanya dapat digunakan satu kali."
        }, 400);
      }

      const id = crypto.randomUUID();
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const passwordHash = await hashPassword(password, salt);
      await env.DB.prepare(`
        INSERT INTO users (id, name, email, password_hash, password_salt, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(id, name, email, passwordHash, toHex(salt), new Date().toISOString()).run();

      // Card issuance is independent from account creation and authentication.
      // A temporary card/database failure must never invalidate the newly created account.
      // The authenticated dashboard can safely retry issuance through the account_card action.
      try {
        await ensureAccountCard(env, { id, name, email });
      } catch (cardError) {
        console.error("Account card issuance deferred:", {
          userId: id,
          errorName: cardError && cardError.name ? String(cardError.name).slice(0, 80) : "UnknownError"
        });
      }

      const session = await createSession(env, { id, name, email });
      const response = json({ success: true, message: "Registrasi berhasil.", user: session.user }, 201);
      response.headers.append("Set-Cookie", `neiltzy_session=${encodeURIComponent(session.token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    if (action === "login") {
      const email = normalizeEmail(body.email);
      const password = body.password;
      if (!email || typeof password !== "string" || password.length > 128) {
        return json({ success: false, error: "Email atau kata sandi salah." }, 401);
      }

      const user = await env.DB.prepare(`
        SELECT id, name, email, password_hash, password_salt, account_status FROM users WHERE email = ?
      `).bind(email).first();
      if (!user) {
        return json({ success: false, error: "Email atau kata sandi salah." }, 401);
      }

      const salt = new Uint8Array(user.password_salt.match(/.{2}/g).map((x) => parseInt(x, 16)));
      const calculated = await hashPassword(password, salt);
      if (!safeEqual(calculated, user.password_hash)) {
        return json({ success: false, error: "Email atau kata sandi salah." }, 401);
      }
      if (user.account_status !== "active") {
        return blockedAccountResponse();
      }

      const session = await createSession(env, user);
      const response = json({ success: true, user: session.user });
      response.headers.append("Set-Cookie", `neiltzy_session=${encodeURIComponent(session.token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    return json({ success: false, error: "Aksi autentikasi tidak dikenal." }, 400);
  } catch (error) {
    console.error("Authentication error:", error);
    return json({ success: false, error: "Proses autentikasi gagal." }, 500);
  }
}
