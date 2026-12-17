

import { handleCors, addCorsHeaders } from "./middleware/cors.js";
import { requireUser } from "./middleware/auth-guard.js";
import { authenticateRequest } from "./middleware/auth.js";
import { securityHeaders } from "./middleware/security.js";

import { handleAuth } from "./api/auth.js";
import { handleChat } from "./api/chat.js";
import { handleCodeLab } from "./api/code-lab.js";
import { handleMemory } from "./api/memory.js";
import { handleConversations } from "./api/conversations.js";
import { handleMessages } from "./api/messages.js";
import { handleMultimodal } from "./api/multimodal.js";
import { getSelfImprovementStatus } from "./core/self-improvement.js";
import { handleImprovement } from "./api/improvement.js";
import { handleOperations } from "./api/operations.js";
import { handleSandbox } from "./api/sandbox.js";
import { recordOperationalEvent } from "./core/operations.js";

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

      } else if (path === "/api/auth/google/config" && request.method === "GET") {
        response = env.GOOGLE_CLIENT_ID
          ? Response.json({ success: true, clientId: env.GOOGLE_CLIENT_ID })
          : Response.json({ success: false, error: "Google OAuth belum dikonfigurasi." }, { status: 503 });

      } else if (
        path === "/api/auth" ||
        path.startsWith("/api/auth/")
      ) {
        if (request.method === "GET") {
          const auth = await authenticateRequest(request, env);
          if (!auth.authenticated) {
            response = auth.response;
          } else {
            const user = await env.DB.prepare(
              "SELECT id, email FROM users WHERE id = ? LIMIT 1"
            ).bind(auth.userId).first();
            response = user
              ? Response.json({ success: true, user })
              : Response.json({ success: false, error: "Akun tidak ditemukan." }, { status: 401 });
          }
        } else {
          response = await handleAuth(request, env);
        }

      } else if (path === "/api/multimodal/image" || path === "/api/multimodal/audio") {
        const auth = await requireUser(request, env);
        response = auth.authorized
          ? await handleMultimodal(request, env, path.endsWith("/image") ? "image" : "audio", auth.userId)
          : auth.response;

      } else if (path === "/api/improvement/proposals" || path.startsWith("/api/improvement/proposals/")) {
        const auth = await requireUser(request, env);
        response = auth.authorized
          ? await handleImprovement(request, env, auth.userId, path)
          : auth.response;

      } else if (path === "/api/operations/summary") {
        const auth = await requireUser(request, env);
        response = auth.authorized
          ? await handleOperations(request, env, auth.userId)
          : auth.response;

      } else if (path === "/api/code-lab/execute" || path === "/api/sandbox") {
        const auth = await requireUser(request, env);
        response = auth.authorized
          ? await handleSandbox(request, env, auth.userId)
          : auth.response;

      } else if (path === "/api/core/status" && request.method === "GET") {
        const auth = await requireUser(request, env);
        response = auth.authorized
          ? Response.json({ success: true, ...getSelfImprovementStatus() })
          : auth.response;

      } else if (
        path === "/api/code-lab/inspect" ||
        path.startsWith("/api/code-lab/inspect/")
      ) {
        const auth = await requireUser(request, env);
        response = auth.authorized
          ? await handleCodeLab(request, env, auth.userId)
          : auth.response;

      } else if (
        path === "/api/chat" ||
        path.startsWith("/api/chat/")
      ) {
        // Chat is available to guests. A valid session adds account memory;
        // conversation storage endpoints remain protected by requireUser.
        let userId = null;
        const authorization = request.headers.get("Authorization");
        if (authorization?.startsWith("Bearer ")) {
          const auth = await authenticateRequest(request, env);
          if (auth.authenticated) userId = auth.userId;
        }
        response = await handleChat(request, env, ctx, userId);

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
      try {
        await recordOperationalEvent(env, {
          severity: "critical",
          eventType: "worker.unhandled.exception",
          detail: {
            path: new URL(request.url).pathname,
            method: request.method,
            message: String(error?.message || error).slice(0, 400)
          }
        });
      } catch (logError) {
        console.error("Worker failure event could not be persisted:", logError);
      }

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
