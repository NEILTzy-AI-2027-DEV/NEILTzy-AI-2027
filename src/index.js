/* === WORKER-COMMUNITY-GUARD START === */
function inspectPayloadForCommunityGuard(text) {
  const value = String(text || "");
  if (!value.trim()) return null;
  if (/\[DEV_AUTH:[A-Za-z0-9_-]{8,}\]/.test(value)) return null;

  if (/\b(anj(ing|g|ir)?|babi|bangsat|bajingan|kampret|tolol|goblok|idiot|brengsek|kontol|memek|jembut|ngentot|perek|pelacur|lonte|sange|colmek|bugil|telanjang|porno|bokep|fuck|shit|bitch|asshole|dick|pussy|nude)\b/i.test(value)) {
    return "Catatan ramah: sepertinya ada kata kurang pas di pesan tadi. Yuk pakai bahasa yang lebih santai dan nyaman agar obrolan tetap seru!";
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

import { handleAuth } from "./api/auth.js";
import { handleChat } from "./api/chat.js";
import { handleMemory } from "./api/memory.js";
import { handleConversations } from "./api/conversations.js";
import { handleMessages } from "./api/messages.js";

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

      if (path === "/api/health" && request.method === "GET") {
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
        response = await handleChat(request, env, ctx);

      } else if (
        path === "/api/memory" ||
        path.startsWith("/api/memory/")
      ) {
        response = await handleMemory(request, env);

      } else if (
        path === "/api/conversations" ||
        path.startsWith("/api/conversations/")
      ) {
        const auth = await requireUser(request, env);

        response = auth.authorized
          ? await handleConversations(request, env, auth.userId)
          : auth.response;

      } else if (
        path === "/api/messages" ||
        path.startsWith("/api/messages/")
      ) {
        const auth = await requireUser(request, env);

        response = auth.authorized
          ? await handleMessages(request, env, auth.userId)
          : auth.response;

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
