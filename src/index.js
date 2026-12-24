/* === WORKER-COMMUNITY-GUARD START === */
function normalizeWorkerText(rawText) {
  const leet = String(rawText || "")
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1|!/g, "i")
    .replace(/3/g, "e")
    .replace(/4|@/g, "a")
    .replace(/5|\$/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b");
  const compact = leet
    .replace(/[^a-z\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();
  return { compact, collapsed: compact.replace(/\s+/g, "") };
}

function inspectPayloadForCommunityGuard(text) {
  const value = String(text || "");
  if (!value.trim()) return null;
  if (/\[DEV_AUTH:[A-Za-z0-9_-]{8,}\]/.test(value)) return null;

  const { compact, collapsed } = normalizeWorkerText(value);
  const pattern = /\b(janc(o+|u+)k|cuk+|anc(uk|rit|or)|anj(ing|g|ir)?|babi|bangsat|bajingan|kampret|tolol|goblok|idiot|brengsek|tai|taik|kontol|memek|jembut|ngentot|entot|perek|pelacur|lonte|sange|colmek|bugil|telanjang|porno|bokep|penis|vagina|fuck|shit|bitch|asshole|dick|pussy|nude)\b/i;

  if (pattern.test(compact) || pattern.test(collapsed)) {
    return "Catatan ramah: sepertinya ada kata kotor atau kurang senonoh di pesan tadi. Yuk pakai bahasa yang lebih santai dan nyaman agar obrolan tetap seru!";
  }
  return null;
}

async function checkRequestCommunityGuard(request) {
  if (!["POST", "PUT", "PATCH"].includes(request.method.toUpperCase())) return null;
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  try {
    const data = await request.clone().json();
    const collected = [];
    const walk = (node) => {
      if (typeof node === "string") collected.push(node);
      else if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === "object") Object.values(node).forEach(walk);
    };
    walk(data);
    for (const item of collected) {
      const warning = inspectPayloadForCommunityGuard(item);
      if (warning) return warning;
    }
  } catch (_) {}
  return null;
}
/* === WORKER-COMMUNITY-GUARD END === */

import { handleCors, addCorsHeaders } from "./middleware/cors.js";
import { requireUser } from "./middleware/auth-guard.js";
import { securityHeaders } from "./middleware/security.js";
import { enforceRateLimit } from "./middleware/rate-limit.js";

import { handleAuth } from "./api/auth.js";
import { handleChat } from "./api/chat.js";
import { handleMemory } from "./api/memory.js";
import { handleConversations } from "./api/conversations.js";
import { handleMessages } from "./api/messages.js";
import { handleResearch } from "./api/research.js";
import { handleSandbox } from "./api/sandbox.js";

function secure(response, request) {
  const corsResponse = addCorsHeaders(response, request);
  return securityHeaders(corsResponse);
}

const app = {
  async fetch(request, env, ctx) {
    try {
      const corsResponse = handleCors(request);

      if (corsResponse) {
        return secure(corsResponse, request);
      }

      const url = new URL(request.url);
      const path = url.pathname;
      let response;

      // The dashboard HTML is private: verify the server-side session before
      // allowing Cloudflare Static Assets to return the document.
      if (path === "/dashboard" || path === "/dashboard.html" || path === "/dashboard/") {
        const auth = await requireUser(request, env);
        if (!auth.authorized) {
          if (auth.response.status === 401 || auth.response.status === 403) {
            response = Response.redirect(new URL("/", request.url), 302);
          } else {
            response = auth.response;
          }
        } else if (!env.ASSETS) {
          response = Response.json({ success: false, error: "Static assets belum tersedia." }, { status: 503 });
        } else if (path === "/dashboard/") {
          response = Response.redirect(new URL("/dashboard", request.url), 302);
        } else {
          const asset = await env.ASSETS.fetch(request);
          const headers = new Headers(asset.headers);
          headers.set("Cache-Control", "private, no-store");
          response = new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
        }

      } else if (path === "/chat" || path === "/chat.html" || path === "/chat/") {
      const auth = await requireUser(request, env);
      if (!auth.authorized) {
        if (auth.response.status === 401 || auth.response.status === 403) {
          response = Response.redirect(new URL("/", request.url), 302);
        } else {
          response = auth.response;
        }
      } else if (!env.ASSETS) {
        response = Response.json({ success: false, error: "Static assets belum tersedia." }, { status: 503 });
      } else if (path === "/chat/") {
        response = Response.redirect(new URL("/chat", request.url), 302);
      } else {
        const chatReq = path === "/chat"
          ? new Request(new URL("/chat.html", request.url).toString(), request)
          : request;
        const asset = await env.ASSETS.fetch(chatReq);
        const headers = new Headers(asset.headers);
        headers.set("Cache-Control", "private, no-store");
        response = new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
      }
    } else if (path === "/api/health" && request.method === "GET") {
        response = Response.json({
          success: true,
          platform: "NEILTzy AI 2027",
          worker: "running"
        });

      } else if (
        path === "/api/auth" ||
        path.startsWith("/api/auth/")
      ) {
        response = await handleAuth(request, env);

      } else if (
        path === "/api/chat" ||
        path.startsWith("/api/chat/")
      ) {
        const __guardWarn = await checkRequestCommunityGuard(request);
          response = __guardWarn
            ? Response.json({ success: false, blocked: true, reply: __guardWarn, message: __guardWarn, warning: __guardWarn }, { status: 200 })
            : await handleChat(request, env, ctx);

      } else if (path === "/api/research" || path.startsWith("/api/research/")) {
        const auth = await requireUser(request, env);
        if (!auth.authorized) {
          response = auth.response;
        } else {
          const limited = await enforceRateLimit(env, "ACCOUNT_API_RATE_LIMITER", "user:" + auth.userId);
          response = limited || await handleResearch(request, env);
        }

      } else if (path === "/api/sandbox" || path.startsWith("/api/sandbox/")) {
        const auth = await requireUser(request, env);
        if (!auth.authorized) {
          response = auth.response;
        } else {
          const limited = await enforceRateLimit(env, "ACCOUNT_API_RATE_LIMITER", "user:" + auth.userId);
          response = limited || await handleSandbox(request, env);
        }

      } else if (
        path === "/api/memory" ||
        path.startsWith("/api/memory/")
      ) {
        const auth = await requireUser(request, env);

        if (!auth.authorized) {
          response = auth.response;
        } else {
          const limited = await enforceRateLimit(
            env,
            "ACCOUNT_API_RATE_LIMITER",
            "user:" + auth.userId
          );
          response = limited || await handleMemory(request, env, auth.userId);
        }

      } else if (
        path === "/api/conversations" ||
        path.startsWith("/api/conversations/")
      ) {
        const auth = await requireUser(request, env);

        if (!auth.authorized) {
          response = auth.response;
        } else {
          const limited = await enforceRateLimit(
            env,
            "ACCOUNT_API_RATE_LIMITER",
            "user:" + auth.userId
          );
          response = limited || await handleConversations(request, env, auth.userId);
        }

      } else if (
        path === "/api/messages" ||
        path.startsWith("/api/messages/")
      ) {
        const auth = await requireUser(request, env);

        if (!auth.authorized) {
          response = auth.response;
        } else {
          const limited = await enforceRateLimit(
            env,
            "ACCOUNT_API_RATE_LIMITER",
            "user:" + auth.userId
          );
          response = limited || await handleMessages(request, env, auth.userId);
        }

      } else {
        response = Response.json(
          {
            success: false,
            error: "Endpoint tidak ditemukan."
          },
          { status: 404 }
        );
      }

      return secure(response, request);

    } catch (error) {
      console.error("NEILTzy Worker Error:", error);

      return secure(
        Response.json(
          {
            success: false,
            error: "Internal server error",
            platform: "NEILTzy AI 2027"
          },
          { status: 500 }
        ),
        request
      );
    }
  }
};

export default app;
