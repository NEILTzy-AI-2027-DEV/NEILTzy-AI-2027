import { authenticateRequest } from "../middleware/auth.js";

const PROVIDER = "google-drive";
const SCOPES = ["openid", "email", "profile", "https://www.googleapis.com/auth/drive.file"];
const COOKIE = "nt_gdrive_oauth";
const MAX_STATE_AGE_MS = 10 * 60 * 1000;

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function randomToken(size = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(size)));
}
function cookie(request, name) {
  const item = (request.headers.get("Cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  if (!item) return "";
  try { return decodeURIComponent(item.slice(name.length + 1)); } catch { return ""; }
}
function clearOAuthCookie() {
  return COOKIE + "=; HttpOnly; Secure; SameSite=Lax; Path=/api/integrations/google-drive; Max-Age=0";
}
function redirect(url, setCookie) {
  const headers = new Headers({ Location: url, "Cache-Control": "no-store" });
  if (setCookie) headers.append("Set-Cookie", setCookie);
  return new Response(null, { status: 302, headers });
}
function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function decodeKey(env) {
  const raw = env.INTEGRATION_ENCRYPTION_KEY;
  if (!raw) throw new Error("INTEGRATION_ENCRYPTION_KEY is not configured");
  const key = fromB64url(raw);
  if (key.length !== 32) throw new Error("INTEGRATION_ENCRYPTION_KEY must be a 32-byte base64url value");
  return key;
}
async function encryptToken(env, value) {
  if (!value) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", decodeKey(env), "AES-GCM", false, ["encrypt"]);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
  return b64url(iv) + "." + b64url(new Uint8Array(encrypted));
}
async function decryptToken(env, value) {
  if (!value) return null;
  const [ivPart, cipherPart] = String(value).split(".");
  if (!ivPart || !cipherPart) throw new Error("Stored integration token is malformed");
  const key = await crypto.subtle.importKey("raw", decodeKey(env), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64url(ivPart) }, key, fromB64url(cipherPart));
  return new TextDecoder().decode(plain);
}
async function audit(env, userId, eventType, details = null) {
  await env.DB.prepare("INSERT INTO integration_audit_events (id,user_id,provider,event_type,details,created_at) VALUES (?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), userId, PROVIDER, eventType, details, new Date().toISOString()).run();
}
async function getConnection(env, userId) {
  return env.DB.prepare("SELECT * FROM external_connections WHERE user_id=? AND provider=? LIMIT 1").bind(userId, PROVIDER).first();
}
async function refreshAccessToken(env, connection) {
  if (!connection.refresh_token_enc) throw new Error("Google Drive refresh token is unavailable. Disconnect and reconnect the account.");
  const refreshToken = await decryptToken(env, connection.refresh_token_enc);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_DRIVE_CLIENT_ID || env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_DRIVE_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error("Google Drive token refresh failed");
  const expiry = new Date(Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000).toISOString();
  await env.DB.prepare("UPDATE external_connections SET access_token_enc=?,access_token_expires_at=?,updated_at=? WHERE user_id=? AND provider=?")
    .bind(await encryptToken(env, data.access_token), expiry, new Date().toISOString(), connection.user_id, PROVIDER).run();
  return data.access_token;
}
async function validAccessToken(env, connection) {
  const expires = Date.parse(connection.access_token_expires_at || "");
  if (connection.access_token_enc && Number.isFinite(expires) && expires > Date.now() + 60000) {
    return decryptToken(env, connection.access_token_enc);
  }
  return refreshAccessToken(env, connection);
}
async function requireSession(request, env) {
  const auth = await authenticateRequest(request, env);
  return auth.authenticated ? { userId: auth.userId, user: auth.user } : { response: auth.response };
}

export async function handleGoogleDrive(request, env) {
  const url = new URL(request.url);
  const callbackUrl = url.origin + "/api/integrations/google-drive/callback";
  const clientId = env.GOOGLE_DRIVE_CLIENT_ID || env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_DRIVE_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET;
  const isCallback = url.pathname.endsWith("/callback");

  if (url.pathname.endsWith("/connect") && request.method === "GET") {
    const session = await requireSession(request, env);
    if (session.response) return session.response;
    if (!clientId || !clientSecret) return json({ success: false, code: "PROVIDER_NOT_CONFIGURED", error: "Google Drive OAuth belum dikonfigurasi." }, 503);
    if (!env.INTEGRATION_ENCRYPTION_KEY) return json({ success: false, code: "ENCRYPTION_NOT_CONFIGURED", error: "Penyimpanan token terenkripsi belum dikonfigurasi." }, 503);
    const state = randomToken();
    const verifier = randomToken(48);
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    const stateData = b64url(new TextEncoder().encode(JSON.stringify({ state, verifier, userId: session.userId, createdAt: Date.now() })));
    const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorize.searchParams.set("client_id", clientId);
    authorize.searchParams.set("redirect_uri", callbackUrl);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("scope", SCOPES.join(" "));
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("code_challenge", challenge);
    authorize.searchParams.set("code_challenge_method", "S256");
    authorize.searchParams.set("access_type", "offline");
    authorize.searchParams.set("prompt", "consent");
    authorize.searchParams.set("include_granted_scopes", "true");
    return redirect(authorize.toString(), COOKIE + "=" + stateData + "; HttpOnly; Secure; SameSite=Lax; Path=/api/integrations/google-drive; Max-Age=600");
  }

  if (isCallback && request.method === "GET") {
    const session = await requireSession(request, env);
    if (session.response) return redirect(url.origin + "/dashboard#projects", clearOAuthCookie());
    const fail = code => redirect(url.origin + "/dashboard#projects?integration_error=" + encodeURIComponent(code), clearOAuthCookie());
    let saved;
    try { saved = JSON.parse(new TextDecoder().decode(fromB64url(cookie(request, COOKIE)))); } catch { return fail("invalid_oauth_state"); }
    const returnedState = url.searchParams.get("state") || "";
    if (!saved || !saved.state || !constantTimeEqual(saved.state, returnedState) || saved.userId !== session.userId ||
        !Number.isFinite(saved.createdAt) || Date.now() - saved.createdAt > MAX_STATE_AGE_MS) return fail("invalid_oauth_state");
    if (url.searchParams.has("error")) return fail("consent_denied");
    const code = url.searchParams.get("code");
    if (!code || !clientId || !clientSecret || !env.INTEGRATION_ENCRYPTION_KEY) return fail("oauth_configuration_missing");
    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: callbackUrl, grant_type: "authorization_code", code_verifier: saved.verifier })
      });
      const token = await tokenResponse.json().catch(() => ({}));
      if (!tokenResponse.ok || !token.access_token) return fail("token_exchange_failed");
      const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: "Bearer " + token.access_token, Accept: "application/json" } });
      const profile = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok || !profile.id || !profile.email) return fail("google_profile_unavailable");
      const previous = await getConnection(env, session.userId);
      const now = new Date().toISOString();
      const accessEnc = await encryptToken(env, token.access_token);
      const refreshEnc = token.refresh_token ? await encryptToken(env, token.refresh_token) : (previous?.provider_subject === String(profile.id) ? previous.refresh_token_enc : null);
      if (!refreshEnc) return fail("offline_access_missing_reconnect");
      await env.DB.prepare(`INSERT INTO external_connections (id,user_id,provider,provider_subject,provider_email,scopes,access_token_enc,refresh_token_enc,access_token_expires_at,status,connected_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,'connected',?,?)
        ON CONFLICT(user_id,provider) DO UPDATE SET provider_subject=excluded.provider_subject,provider_email=excluded.provider_email,scopes=excluded.scopes,access_token_enc=excluded.access_token_enc,refresh_token_enc=excluded.refresh_token_enc,access_token_expires_at=excluded.access_token_expires_at,status='connected',updated_at=excluded.updated_at`)
        .bind(crypto.randomUUID(), session.userId, PROVIDER, String(profile.id), String(profile.email).slice(0,254), JSON.stringify(SCOPES), accessEnc, refreshEnc,
          new Date(Date.now() + Math.max(60, Number(token.expires_in) || 3600) * 1000).toISOString(), now, now).run();
      await audit(env, session.userId, "connected", JSON.stringify({ email: String(profile.email).slice(0,254), scopes: SCOPES }));
      return redirect(url.origin + "/dashboard?integration=google_drive_connected#projects", clearOAuthCookie());
    } catch (error) {
      console.error("Google Drive OAuth callback failed:", error);
      return fail("connection_failed");
    }
  }

  const session = await requireSession(request, env);
  if (session.response) return session.response;

  if (url.pathname.endsWith("/status") && request.method === "GET") {
    const connection = await getConnection(env, session.userId);
    return json({ success: true, provider: PROVIDER, connected: Boolean(connection && connection.status === "connected"),
      accountEmail: connection?.provider_email || null, scopes: connection ? JSON.parse(connection.scopes || "[]") : [], connectedAt: connection?.connected_at || null,
      capabilities: { listAppAuthorizedFiles: Boolean(connection && connection.status === "connected") } });
  }

  if (url.pathname.endsWith("/files") && request.method === "GET") {
    const connection = await getConnection(env, session.userId);
    if (!connection || connection.status !== "connected") return json({ success: false, code: "NOT_CONNECTED", error: "Google Drive belum terhubung." }, 409);
    try {
      const accessToken = await validAccessToken(env, connection);
      const params = new URLSearchParams({ pageSize: "25", orderBy: "modifiedTime desc", fields: "files(id,name,mimeType,modifiedTime,webViewLink),nextPageToken" });
      if (url.searchParams.get("pageToken")) params.set("pageToken", url.searchParams.get("pageToken").slice(0,2048));
      const response = await fetch("https://www.googleapis.com/drive/v3/files?" + params, { headers: { Authorization: "Bearer " + accessToken, Accept: "application/json" } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) return json({ success: false, error: "Google Drive menolak permintaan daftar file." }, response.status === 401 ? 401 : 502);
      await audit(env, session.userId, "files_listed");
      return json({ success: true, files: Array.isArray(data.files) ? data.files : [], nextPageToken: data.nextPageToken || null });
    } catch (error) {
      console.error("Google Drive files request failed:", error);
      return json({ success: false, error: "Tidak dapat mengambil daftar file Google Drive." }, 502);
    }
  }

  if (url.pathname.endsWith("/disconnect") && request.method === "POST") {
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return json({ success: false, error: "Origin tidak diizinkan." }, 403);
    const connection = await getConnection(env, session.userId);
    if (!connection) return json({ success: true, connected: false });
    try {
      const token = connection.refresh_token_enc ? await decryptToken(env, connection.refresh_token_enc) : await decryptToken(env, connection.access_token_enc);
      if (token) await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }) }).catch(() => null);
    } catch (error) {
      console.warn("Google Drive token revocation could not be confirmed:", error);
    }
    await env.DB.prepare("DELETE FROM external_connections WHERE user_id=? AND provider=?").bind(session.userId, PROVIDER).run();
    await audit(env, session.userId, "disconnected");
    return json({ success: true, connected: false, message: "Koneksi lokal dihapus; pencabutan token diminta ke Google." });
  }

  return json({ success: false, error: "Endpoint integrasi Google Drive tidak ditemukan." }, 404);
}
