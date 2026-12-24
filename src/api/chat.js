import { runAI } from "../ai/engine.js";
import { buildSystemPrompt } from "../core/system-prompt.js";
import { authenticateRequest } from "../middleware/auth.js";
import { enforceRateLimit } from "../middleware/rate-limit.js";
import { createConversation } from "../core/conversation-manager.js";
import { saveMessage } from "../core/message-manager.js";

const GUEST_QUOTA_LIMIT = 10;
const GUEST_COOKIE_NAME = "neiltzy_guest_token";
const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function parseCookies(header = "") {
  const map = new Map();
  for (const part of String(header).split(";")) {
    const item = part.trim(); const index = item.indexOf("=");
    if (index < 0) continue;
    const key = item.slice(0, index).trim(); const raw = item.slice(index + 1).trim();
    if (!key || !raw) continue;
    try { map.set(key, decodeURIComponent(raw)); } catch { map.set(key, raw); }
  }
  return map;
}
function generateGuestToken() {
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
function buildGuestCookie(token, request) {
  const parts = [`${GUEST_COOKIE_NAME}=${encodeURIComponent(token)}`, "Path=/", `Max-Age=${GUEST_COOKIE_MAX_AGE}`, "HttpOnly", "SameSite=Lax"];
  if (new URL(request.url).protocol === "https:") parts.push("Secure");
  return parts.join("; ");
}
function jsonWithHeaders(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders } });
}
function isSuccessfulAIResult(result) {
  if (!result || typeof result !== "object" || result.success === false || result.error) return false;
  const answer = result.response ?? result.reply ?? result.message ?? result.text ?? result.answer ?? "";
  return typeof answer === "string" && answer.trim().length > 0;
}
async function getOrInitGuestQuotaRow(db, guestHash, now) {
  await db.prepare(`INSERT OR IGNORE INTO guest_quotas (guest_hash, messages_used, created_at, updated_at, last_seen_at) VALUES (?, 0, ?, ?, ?)`).bind(guestHash, now, now, now).run();
  const row = await db.prepare("SELECT messages_used FROM guest_quotas WHERE guest_hash = ? LIMIT 1").bind(guestHash).first();
  const used = Number.isFinite(Number(row?.messages_used)) ? Math.max(0, Math.min(GUEST_QUOTA_LIMIT, Number(row.messages_used))) : 0;
  return { used };
}
async function consumeGuestQuotaAtomically(db, guestHash, now) {
  const result = await db.prepare(`UPDATE guest_quotas SET messages_used = messages_used + 1, updated_at = ?, last_seen_at = ? WHERE guest_hash = ? AND messages_used < ?`).bind(now, now, guestHash, GUEST_QUOTA_LIMIT).run();
  if (Number(result?.meta?.changes ?? 0) <= 0) return { consumed: false, used: GUEST_QUOTA_LIMIT, remaining: 0 };
  const row = await db.prepare("SELECT messages_used FROM guest_quotas WHERE guest_hash = ? LIMIT 1").bind(guestHash).first();
  const used = Number.isFinite(Number(row?.messages_used)) ? Math.max(0, Math.min(GUEST_QUOTA_LIMIT, Number(row.messages_used))) : GUEST_QUOTA_LIMIT;
  return { consumed: true, used, remaining: Math.max(0, GUEST_QUOTA_LIMIT - used) };
}

export async function handleChat(request, env, ctx) {
  if (request.method !== "POST") {
    return Response.json({ success: false, error: "Method not allowed" }, { status: 405 });
  }

  let guestSetCookieHeader = null;

  try {
    const body = await request.json();
    const message = body.message;
    const preferredProvider = body.provider ?? body.preferredProvider;
    const mode = typeof body.mode === "string" ? body.mode : "chat";
    const userInstructions = typeof body.userInstructions === "string" ? body.userInstructions : "";
    const memoryContext = typeof body.memoryContext === "string" ? body.memoryContext : "";

    if (typeof message !== "string" || !message.trim() || message.length > 12000) {
      return Response.json({ success: false, error: "Pesan tidak valid." }, { status: 400 });
    }

    const cookieHeader = request.headers.get("Cookie") || "";
    const hasSessionCookie = cookieHeader.split(";").some(part => part.trim().startsWith("neiltzy_session="));
    let userId = null;
    if (hasSessionCookie) {
      const authentication = await authenticateRequest(request, env);
      if (!authentication.authenticated) return authentication.response;
      userId = authentication.userId;
    }


    let guestHash = null;
    let currentGuestUsed = 0;
    const nowIso = new Date().toISOString();
    if (!userId) {
      if (!env?.DB) {
        return Response.json({ success: false, code: "GUEST_QUOTA_UNAVAILABLE", error: "Layanan mode tamu sementara tidak tersedia." }, { status: 503 });
      }
      const cookies = parseCookies(cookieHeader);
      let guestToken = cookies.get(GUEST_COOKIE_NAME);
      if (!/^[a-f0-9]{64}$/i.test(String(guestToken || ""))) {
        guestToken = generateGuestToken();
        guestSetCookieHeader = buildGuestCookie(guestToken, request);
      }
      guestHash = await sha256Hex(guestToken);
      const state = await getOrInitGuestQuotaRow(env.DB, guestHash, nowIso);
      currentGuestUsed = state.used;
      if (currentGuestUsed >= GUEST_QUOTA_LIMIT) {
        return jsonWithHeaders({
          success: false, code: "GUEST_QUOTA_EXCEEDED", requireAuth: true, authRequired: true,
          error: "Kuota 10 pertanyaan gratis mode tamu telah habis. Silakan Login atau Sign Up untuk melanjutkan.",
          guestQuota: { limit: GUEST_QUOTA_LIMIT, used: GUEST_QUOTA_LIMIT, remaining: 0 }
        }, 429, guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {});
      }
    }

    const rateLimitKey = userId
      ? "user:" + userId
      : "guest:" + (guestHash || request.headers.get("CF-Connecting-IP") || "unknown");
    const rateLimitResponse = await enforceRateLimit(env, "CHAT_RATE_LIMITER", rateLimitKey);
    if (rateLimitResponse) {
      if (guestSetCookieHeader) {
        const headers = new Headers(rateLimitResponse.headers);
        headers.append("Set-Cookie", guestSetCookieHeader);
        return new Response(rateLimitResponse.body, { status: rateLimitResponse.status, statusText: rateLimitResponse.statusText, headers });
      }
      return rateLimitResponse;
    }

    const cleanMessage = message.trim();
    const systemPrompt = buildSystemPrompt({
      userInstructions,
      memoryContext,
      mode
    });

    // Every chat request enters the same NEILTzy Core control plane.
    // API handlers do not independently select engines or bypass Core.
    const result = await runAI({
      message: cleanMessage,
      env,
      preferredProvider,
      systemPrompt,
      teacherConsultation: body.teacherConsultation === true,
      retainForLearning: body.retainForLearning === true,
      learningConsent: body.learningConsent === true,
      mode
    });


    const aiSucceeded = isSuccessfulAIResult(result);
    let guestQuotaPayload = null;
    if (!userId) {
      if (!aiSucceeded) {
        guestQuotaPayload = { limit: GUEST_QUOTA_LIMIT, used: currentGuestUsed, remaining: Math.max(0, GUEST_QUOTA_LIMIT - currentGuestUsed) };
      } else {
        const consumed = await consumeGuestQuotaAtomically(env.DB, guestHash, new Date().toISOString());
        if (!consumed.consumed) {
          return jsonWithHeaders({
            success: false, code: "GUEST_QUOTA_EXCEEDED", requireAuth: true, authRequired: true,
            error: "Kuota 10 pertanyaan gratis mode tamu telah habis. Silakan Login atau Sign Up untuk melanjutkan.",
            guestQuota: { limit: GUEST_QUOTA_LIMIT, used: GUEST_QUOTA_LIMIT, remaining: 0 }
          }, 429, guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {});
        }
        guestQuotaPayload = { limit: GUEST_QUOTA_LIMIT, used: consumed.used, remaining: consumed.remaining };
      }
    }

    const responseText = result?.response || result?.reply || result?.message || result?.text || "";
    if (!userId) {
      return jsonWithHeaders({
        ...(result && typeof result === "object" ? result : { success: Boolean(aiSucceeded) }),
        ...(guestQuotaPayload ? { guestQuota: guestQuotaPayload } : {})
      }, aiSucceeded ? 200 : 502, guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {});
    }

    let conversationId = typeof body.conversationId === "string" ? body.conversationId : "";
    try {
      let conversation = null;
      if (conversationId) {
        conversation = await env.DB.prepare(
          "SELECT id FROM conversations WHERE id = ? AND user_id = ? LIMIT 1"
        ).bind(conversationId, userId).first();
      }
      if (!conversation) {
        const created = await createConversation(env, userId, cleanMessage.slice(0, 120));
        conversationId = created.id;
      }

      await saveMessage(env, userId, conversationId, "user", cleanMessage);
      if (typeof responseText === "string" && responseText.trim()) {
        await saveMessage(env, userId, conversationId, "assistant", responseText.slice(0, 50000));
      }
      return Response.json({ ...result, conversationId, historySaved: true });
    } catch (storageError) {
      console.error("Chat history persistence error:", storageError);
      return Response.json({
        ...result,
        historySaved: false,
        conversationId: conversationId || null
      });
    }
  } catch (error) {
    console.error("Chat API error:", error);
    const missingQuotaTable = /no such table:\s*guest_quotas/i.test(String(error?.message || error));
    return jsonWithHeaders({
      success: false,
      code: missingQuotaTable ? "GUEST_QUOTA_MIGRATION_REQUIRED" : "CHAT_PROCESSING_FAILED",
      error: missingQuotaTable ? "Database kuota tamu belum dimigrasikan. Jalankan migrasi 0007_guest_quota.sql." : "NEILTzy gagal memproses pesan."
    }, missingQuotaTable ? 503 : 500, guestSetCookieHeader ? { "Set-Cookie": guestSetCookieHeader } : {});
  }
}
