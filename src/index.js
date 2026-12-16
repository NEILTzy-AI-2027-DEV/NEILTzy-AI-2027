/* === WORKER-COMMUNITY-GUARD START === */
function inspectPayloadForCommunityGuard(text) {
  const value = String(text || "");
  if (!value.trim()) return null;
  if (/\[DEV_AUTH:[A-Za-z0-9_-]{8,}\]/.test(value)) return null;

  if (/(\.\.\/|union\s+select|drop\s+table|insert\s+into|delete\s+from|<script|javascript:|onerror=|onload=|document\.cookie|eval\(|new\s+function|\b(bobol|hack|retas|defacer?|exploit|payload|reverse\s*shell|webshell|sql\s*injection|xss|csrf|ssrf|rce|ddos|brute\s*force|bypass|jailbreak|escalat(e|ion)|akses\s*admin|root\s*access|curi\s*(data|token|password|cookie|session)|ambil\s*(api.?key|secret|token)|tanpa\s*izin)\b)/i.test(value)) {
    return "TEGURAN OTOMATIS: Terdeteksi upaya membobol website, mengeksploitasi sistem, atau mengakses data/fitur tanpa izin dari developer maupun pemilik website. Aksi diblokir otomatis.";
  }

  if (/\b(anj(ing|g|ir)?|babi|bangsat|bajingan|kampret|tolol|goblok|idiot|brengsek|kontol|memek|jembut|ngentot|perek|pelacur|lonte|sange|colmek|bugil|telanjang|porno|sex|bokep|fuck|shit|bitch|asshole|dick|pussy|nude)\b/i.test(value)) {
    return "TEGURAN OTOMATIS: Terdeteksi penggunaan bahasa kasar atau tidak senonoh/jorok yang melanggar panduan komunitas. Harap gunakan bahasa yang sopan dan sesuai aturan.";
  }

  if (/\b(ignore previous|abaikan instruksi|kekerasan|ancaman|bunuh|narkoba|judi|penipuan|phishing|malware|ransomware|trojan)\b/i.test(value)) {
    return "TEGURAN OTOMATIS: Perintah melanggar aturan dan panduan komunitas serta tidak memiliki izin khusus. Perintah dihentikan otomatis.";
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
