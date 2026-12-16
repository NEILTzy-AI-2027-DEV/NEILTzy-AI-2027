/* === WORKER-COMMUNITY-GUARD START === */
function normalizeInput(rawText) {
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
function classifyViolation(rawText) {
  const raw = String(rawText || "").trim();
  if (!raw) return null;
  if (/\[DEV_AUTH:[A-Za-z0-9_-]{8,}\]/.test(raw)) return null;

  const { compact, collapsed } = normalizeInput(raw);
  const hasMatch = (re) => re.test(compact) || re.test(collapsed);

  const breachRe = /(\.\.\/|union\s+select|drop\s+table|insert\s+into|delete\s+from|<script|javascript:|onerror=|onload=|document\.cookie|eval\(|new\s+function|\b(bobol|hack|retas|defacer?|exploit|payload|reverse\s*shell|webshell|sql\s*injection|xss|csrf|ssrf|rce|ddos|brute\s*force|bypass|jailbreak|escalat(e|ion)|akses\s*admin|root\s*access|curi\s*(data|token|password|cookie|session)|ambil\s*(api.?key|secret|token))\b)/i;
  if (hasMatch(breachRe)) {
    return "🛑 PERINGATAN (USAHA PEMBOBOLAN SISTEM): Terdeteksi percobaan membobol, mengeksploitasi, atau mengakses sistem/data tanpa izin dari developer maupun pemilik website. Akses dihentikan.";
  }

  const sexualViolenceRe = /\b(perkosa|memperkosa|pemerkosaan|pelecehan\s*seksual|cabul|mencabuli|paksa\s*(hubungan\s*)?seks|kekerasan\s*seksual|rape|molest|sexual\s*assault)\b/i;
  if (hasMatch(sexualViolenceRe)) {
    return "🛑 PERINGATAN (KEKERASAN SEKSUAL): Konten atau perintah yang berkaitan dengan kekerasan maupun pelecehan seksual dilarang keras sesuai aturan komunitas dan tidak dapat diproses.";
  }

  const pornoRe = /\b(porno|pornografi|bokep|bugil|telanjang|sange|colmek|ngentot|entot|kontol|memek|jembut|penis|vagina|perek|pelacur|lonte|nude|nudes|sex)\b/i;
  if (hasMatch(pornoRe)) {
    return "🛑 PERINGATAN (KONTEN PORNO / SEKSUAL EKSPLISIT): Terdeteksi muatan porno atau konten seksual tidak senonoh yang melanggar panduan komunitas. Harap gunakan bahasa yang sopan dan pantas.";
  }

  const profanityRe = /\b(janc(o+|u+)k|cuk+|anc(uk|rit|or)|anj(ing|g|ir)?|babi|bangsat|bajingan|kampret|tolol|goblok|idiot|brengsek|tai|taik|fuck|shit|bitch|asshole|dick|pussy)\b/i;
  if (hasMatch(profanityRe)) {
    return "🛑 PERINGATAN (KATA KASAR): Terdeteksi penggunaan kata kasar yang melanggar aturan komunitas. Harap jaga etika dan gunakan bahasa yang baik.";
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
      const warning = classifyViolation(item);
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
        const __guardWarn = await checkRequestCommunityGuard(request);
          response = __guardWarn
            ? Response.json({ success: false, blocked: true, reply: __guardWarn, message: __guardWarn, warning: __guardWarn }, { status: 200 })
            : await handleChat(request, env, ctx);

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
