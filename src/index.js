
import { handleCors } from "./middleware/cors.js";
import { handleChat } from "./api/chat.js";
import { handleAuth } from "./api/auth.js";
import { handleMemory } from "./api/memory.js";

const app = {
  async fetch(request, env, ctx) {
    const cors = handleCors(request);
    if (cors) return cors;

    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        success: true,
        platform: "NEILTzy AI 2027",
        status: "online"
      });
    }

    if (url.pathname.startsWith("/api/auth")) {
      return handleAuth(request, env);
    }

    if (url.pathname.startsWith("/api/chat")) {
      return handleChat(request, env, ctx);
    }

    if (url.pathname.startsWith("/api/memory")) {
      return handleMemory(request, env);
    }

    return Response.json({
      success: true,
      platform: "NEILTzy AI 2027",
      message: "NEILTzy Core is ready."
    });
  }
};

export default app;
