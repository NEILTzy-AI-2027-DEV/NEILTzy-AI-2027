import { runAI } from "../ai/engine.js";
import { buildSystemPrompt } from "../core/system-prompt.js";
import { authenticateRequest } from "../middleware/auth.js";
import { enforceRateLimit } from "../middleware/rate-limit.js";
import { createConversation } from "../core/conversation-manager.js";
import { saveMessage } from "../core/message-manager.js";

export async function handleChat(request, env, ctx) {
  if (request.method !== "POST") {
    return Response.json({ success: false, error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.json();
    const message = body.message;
    const preferredProvider = body.provider;
    const mode = typeof body.mode === "string" ? body.mode : "chat";
    const userInstructions = typeof body.userInstructions === "string" ? body.userInstructions : "";
    const memoryContext = typeof body.memoryContext === "string" ? body.memoryContext : "";

    if (typeof message !== "string" || !message.trim() || message.length > 12000) {
      return Response.json({ success: false, error: "Pesan tidak valid." }, { status: 400 });
    }

    const authorization = request.headers.get("Authorization") || "";
    let userId = null;
    if (authorization) {
      if (!authorization.startsWith("Bearer ")) {
        return Response.json({ success: false, error: "Format token autentikasi tidak valid." }, { status: 401 });
      }
      const authentication = await authenticateRequest(request, env);
      if (!authentication.authenticated) return authentication.response;
      userId = authentication.userId;
    }

    const rateLimitKey = userId
      ? "user:" + userId
      : "guest:" + (request.headers.get("CF-Connecting-IP") || "unknown");
    const rateLimitResponse = await enforceRateLimit(env, "CHAT_RATE_LIMITER", rateLimitKey);
    if (rateLimitResponse) return rateLimitResponse;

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

    const responseText = result?.response || result?.reply || result?.message || result?.text || "";
    if (!userId) return Response.json(result);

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
    return Response.json({
      success: false,
      error: "NEILTzy gagal memproses pesan."
    }, { status: 500 });
  }
}
