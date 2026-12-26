import { runAI } from "../ai/engine.js";
import { buildSystemPrompt } from "../core/system-prompt.js";
import { authenticateRequest } from "../middleware/auth.js";
import { enforceRateLimit } from "../middleware/rate-limit.js";
import { createConversation } from "../core/conversation-manager.js";
import { saveMessage } from "../core/message-manager.js";

const GUEST_QUOTA_LIMIT = 10;
const GUEST_COOKIE_NAME = "neiltzy_guest_token";
const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

const ENGINE_PROFILES = Object.freeze({
  auto: {
    id: "auto",
    label: "Auto • Smart Fallback",
    engine: "neiltzy-core-smart-fallback",
    provider: "auto",
    description: "Terintegrasi langsung ke sistem AI NEILTzy AI dengan smart fallback"
  },
  gemini: {
    id: "gemini",
    label: "Gemini Engine",
    engine: "gemini",
    provider: "gemini",
    description: "Terintegrasi dengan infrastruktur Gemini"
  },
  openai: {
    id: "openai",
    label: "OpenAI Engine",
    engine: "openai",
    provider: "openai",
    description: "Terintegrasi dengan infrastruktur OpenAI"
  },
  cloudflare: {
    id: "cloudflare",
    label: "Cloudflare AI",
    engine: "cloudflare-workers-ai",
    provider: "cloudflare",
    description: "Terintegrasi dengan infrastruktur Cloudflare Workers AI"
  }
});

function resolveEngineProfile(body = {}) {
  const raw =
    typeof body.engine === "string" && body.engine.trim()
      ? body.engine
      : typeof body.provider === "string" && body.provider.trim()
        ? body.provider
        : typeof body.aiEngine === "string" && body.aiEngine.trim()
          ? body.aiEngine
          : "auto";

  const normalized = raw.trim().toLowerCase();

  if (
    normalized === "auto" ||
    normalized === "smart-fallback" ||
    normalized === "smart_fallback" ||
    normalized === "neiltzy" ||
    normalized === "neiltzy-ai" ||
    normalized === "default"
  ) {
    return ENGINE_PROFILES.auto;
  }

  if (normalized.includes("gemini") || normalized === "google") {
    return ENGINE_PROFILES.gemini;
  }

  if (normalized.includes("openai") || normalized.includes("gpt")) {
    return ENGINE_PROFILES.openai;
  }

  if (
    normalized.includes("cloudflare") ||
    normalized.includes("cf") ||
    normalized.includes("workers-ai")
  ) {
    return ENGINE_PROFILES.cloudflare;
  }

  return ENGINE_PROFILES.auto;
}

function parseCookies(cookieHeader = "") {
  const cookies = new Map();
  for (const part of String(cookieHeader).split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const rawVal = trimmed.slice(eqIdx + 1).trim();
    if (!key || !rawVal) continue;
    try {
      cookies.set(key, decodeURIComponent(rawVal));
    } catch {
      cookies.set(key, rawVal);
    }
  }
  return cookies;
}

function isValidHexToken64(val) {
  return typeof val === "string" && /^[a-f0-9]{64}$/i.test(val.trim());
}

function generateGuestToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(value) {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function isHttpsRequest(request) {
  try {
    const proto = (request.headers.get("X-Forwarded-Proto") || "").toLowerCase();
    if (proto === "https") return true;
    const url = new URL(request.url);
    return url.protocol === "https:";
  } catch {
    return true;
  }
}

function buildGuestCookie(token, isHttps = true) {
  const parts = [
    `${GUEST_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${GUEST_COOKIE_MAX_AGE}`,
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

function jsonWithHeaders(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders
    }
  });
}

function isSuccessfulAIResult(result) {
  if (!result || typeof result !== "object") return false;
  if (result.success === false || result.error) return false;
  const text =
    result.response ??
    result.reply ??
    result.message ??
    result.text ??
    result.answer ??
    "";
  return typeof text === "string" && text.trim().length > 0;
}

async function getOrInitGuestQuotaRow(db, guestHash, nowIso) {
  await db
    .prepare(
      `INSERT OR IGNORE INTO guest_quotas (
         guest_hash,
         messages_used,
         created_at,
         updated_at,
         last_seen_at
       ) VALUES (?, 0, ?, ?, ?)`
    )
    .bind(guestHash, nowIso, nowIso, nowIso)
    .run();

  const row = await db
    .prepare(
      `SELECT guest_hash, messages_used
       FROM guest_quotas
       WHERE guest_hash = ?
       LIMIT 1`
    )
    .bind(guestHash)
    .first();

  const used = Number.isFinite(Number(row?.messages_used))
    ? Math.max(0, Math.min(GUEST_QUOTA_LIMIT, Number(row.messages_used)))
    : 0;

  return { used };
}

async function consumeGuestQuotaAtomically(db, guestHash, nowIso) {
  const res = await db
    .prepare(
      `UPDATE guest_quotas
       SET messages_used = messages_used + 1,
           updated_at = ?,
           last_seen_at = ?
       WHERE guest_hash = ?
         AND messages_used < ?`
    )
    .bind(nowIso, nowIso, guestHash, GUEST_QUOTA_LIMIT)
    .run();

  const changes = Number(res?.meta?.changes ?? 0);
  if (changes <= 0) {
    return { consumed: false, used: GUEST_QUOTA_LIMIT, remaining: 0 };
  }

  const updatedRow = await db
    .prepare(
      `SELECT messages_used
       FROM guest_quotas
       WHERE guest_hash = ?
       LIMIT 1`
    )
    .bind(guestHash)
    .first();

  const used = Number.isFinite(Number(updatedRow?.messages_used))
    ? Math.max(0, Math.min(GUEST_QUOTA_LIMIT, Number(updatedRow.messages_used)))
    : GUEST_QUOTA_LIMIT;

  return {
    consumed: true,
    used,
    remaining: Math.max(0, GUEST_QUOTA_LIMIT - used)
  };
}

export async function handleChat(request, env, ctx) {
  if (request.method !== "POST") {
    return Response.json({ success: false, error: "Method not allowed" }, { status: 405 });
  }

  let guestSetCookieHeader = null;

  try {
    const body = await request.json();
    const message = body?.message;
    const mode = typeof body?.mode === "string" ? body.mode : "chat";
    const userInstructions =
      typeof body?.userInstructions === "string" ? body.userInstructions : "";
    const memoryContext = typeof body?.memoryContext === "string" ? body.memoryContext : "";
    const engineProfile = resolveEngineProfile(body);

    if (typeof message !== "string" || !message.trim() || message.length > 12000) {
      return Response.json({ success: false, error: "Pesan tidak valid." }, { status: 400 });
    }

    const cookieHeader = request.headers.get("Cookie") || "";
    const cookies = parseCookies(cookieHeader);
    const hasSessionCookie = cookies.has("neiltzy_session");

    let userId = null;
    if (hasSessionCookie) {
      const authentication = await authenticateRequest(request, env);
      if (authentication.authenticated) {
        userId = authentication.userId;
      } else {
        const respStatus = authentication.response?.status;
        let payload = null;
        try {
          payload = await authentication.response.clone().json();
        } catch {
          payload = null;
        }
        const isSuspended =
          respStatus === 403 ||
          payload?.code === "ACCOUNT_SUSPENDED" ||
          payload?.blocked === true;

        // ACCOUNT_SUSPENDED wajib selalu diblokir.
        if (isSuspended) {
          return authentication.response;
        }

        // Cookie sesi kedaluwarsa / tidak valid tidak memblokir Guest Mode yang sah.
        userId = null;
      }
    }

    let guestHash = null;
    let guestQuotaPayload = null;
    const nowIso = new Date().toISOString();

    if (!userId) {
      // Fail closed: anonymous requests never reach an AI provider without D1 quota enforcement.
      if (!env?.DB) return jsonWithHeaders({ success: false, code: "GUEST_QUOTA_UNAVAILABLE", error: "Mode tamu sementara tidak tersedia karena kuota belum dapat diverifikasi." }, 503);
      const existingToken = cookies.get(GUEST_COOKIE_NAME);
      let guestToken = null;

      if (isValidHexToken64(existingToken)) {
        guestToken = existingToken.trim().toLowerCase();
      } else {
        guestToken = generateGuestToken();
        guestSetCookieHeader = buildGuestCookie(guestToken, isHttpsRequest(request));
      }

      guestHash = await sha256Hex(guestToken);

      const initState = await getOrInitGuestQuotaRow(env.DB, guestHash, nowIso);
      if (initState.used >= GUEST_QUOTA_LIMIT) {
          const headers = guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {};
          return jsonWithHeaders(
            {
              success: false,
              code: "GUEST_QUOTA_EXCEEDED",
              requireAuth: true,
              authRequired: true,
              error:
                "Kuota 10 pertanyaan gratis mode tamu telah habis. Silakan Login atau Sign Up untuk melanjutkan.",
              guestQuota: {
                limit: GUEST_QUOTA_LIMIT,
                used: GUEST_QUOTA_LIMIT,
                remaining: 0
              }
            },
            429,
            headers
          );
        }
      }
    }

    if (!userId) {
      // Secondary network throttle limits rapid cookie rotation by anonymous visitors.
      const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
      const ipLimit = await enforceRateLimit(env, "CHAT_RATE_LIMITER", "guest-ip:" + clientIp);
      if (ipLimit) return ipLimit;
    }

    const rateLimitIdentity = userId ? "user:" + userId : "guest:" + guestHash;
    const rateLimitResponse = await enforceRateLimit(env, "CHAT_RATE_LIMITER", rateLimitIdentity);
    if (rateLimitResponse) {
      if (guestSetCookieHeader) {
        const cloned = rateLimitResponse.clone();
        const headers = new Headers(cloned.headers);
        headers.append("Set-Cookie", guestSetCookieHeader);
        return new Response(cloned.body, {
          status: cloned.status,
          statusText: cloned.statusText,
          headers
        });
      }
      return rateLimitResponse;
    }

    const cleanMessage = message.trim();
    const systemPrompt = buildSystemPrompt({
      userInstructions,
      memoryContext,
      mode,
      engineProfile
    });

    // Reserve the guest attempt atomically BEFORE calling any AI provider.
    // Even failed provider calls count: provider-side work may already consume credits.
    if (!userId) {
      const reservation = await consumeGuestQuotaAtomically(env.DB, guestHash, nowIso);
      if (!reservation.consumed) {
        const headers = guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {};
        return jsonWithHeaders(
          {
            success: false,
            code: "GUEST_QUOTA_EXCEEDED",
            requireAuth: true,
            authRequired: true,
            error: "Kuota 10 percobaan gratis mode tamu telah habis. Silakan Login atau Sign Up untuk melanjutkan.",
            guestQuota: { limit: GUEST_QUOTA_LIMIT, used: GUEST_QUOTA_LIMIT, remaining: 0 }
          },
          429,
          headers
        );
      }
      guestQuotaPayload = { limit: GUEST_QUOTA_LIMIT, used: reservation.used, remaining: reservation.remaining };
    }

    // Knowledge ownership is derived only from the verified session or the
    // server-validated guest cookie hash; never from request JSON.
    const coreContext = userId
      ? { auth: { userId } }
      : { session: { guestId: guestHash || "guest:ephemeral" } };

    // Every chat request enters the same NEILTzy Core control plane.
    // API handlers do not independently select engines or bypass Core.
    const result = await runAI({
      message: cleanMessage,
      env,
      preferredProvider: engineProfile.provider,
      strictProvider: engineProfile.id !== "auto",
      engine: engineProfile.engine,
      engineId: engineProfile.id,
      engineLabel: engineProfile.label,
      systemPrompt,
      teacherConsultation: body?.teacherConsultation === true,
      retainForLearning: body?.retainForLearning === true,
      learningConsent: body?.learningConsent === true,
      coreContext,
      mode
    });

    const aiSucceeded = isSuccessfulAIResult(result);

    const responseText =
      result?.response || result?.reply || result?.message || result?.text || "";

    if (!userId) {
      const headers = guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {};
      return jsonWithHeaders(
        {
          ...(result && typeof result === "object" ? result : { success: Boolean(aiSucceeded) }),
          engine: engineProfile.id,
          engineLabel: engineProfile.label,
          ...(guestQuotaPayload ? { guestQuota: guestQuotaPayload } : {})
        },
        aiSucceeded ? 200 : 502,
        headers
      );
    }

    let conversationId = typeof body?.conversationId === "string" ? body.conversationId : "";
    try {
      let conversation = null;
      if (conversationId) {
        conversation = await env.DB.prepare(
          "SELECT id FROM conversations WHERE id = ? AND user_id = ? LIMIT 1"
        )
          .bind(conversationId, userId)
          .first();
      }
      if (!conversation) {
        const created = await createConversation(env, userId, cleanMessage.slice(0, 120));
        conversationId = created.id;
      }

      await saveMessage(env, userId, conversationId, "user", cleanMessage);
      if (typeof responseText === "string" && responseText.trim()) {
        await saveMessage(env, userId, conversationId, "assistant", responseText.slice(0, 50000));
      }
      return Response.json({
        ...result,
        engine: engineProfile.id,
        engineLabel: engineProfile.label,
        conversationId,
        historySaved: true
      });
    } catch (storageError) {
      console.error("Chat history persistence error:", storageError);
      return Response.json({
        ...result,
        engine: engineProfile.id,
        engineLabel: engineProfile.label,
        historySaved: false,
        conversationId: conversationId || null
      });
    }
  } catch (error) {
    console.error("Chat API error:", error);
    const headers = guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {};
    const selectedProviderError = error?.code === "SELECTED_PROVIDER_UNAVAILABLE";
    const providerExecutionError = error?.code === "ALL_PROVIDERS_FAILED";
    return jsonWithHeaders(
      {
        success: false,
        ...(error?.code ? { code: error.code } : {}),
        ...(guestQuotaPayload ? { guestQuota: guestQuotaPayload } : {}),
        error: selectedProviderError || providerExecutionError
          ? error.message
          : "NEILTzy gagal memproses pesan."
      },
      selectedProviderError ? 503 : providerExecutionError ? 502 : 500,
      headers
    );
  }
}
