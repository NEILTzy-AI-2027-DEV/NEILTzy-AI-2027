
import {
  createConversation,
  getConversations,
  deleteConversation
} from "../core/conversation-manager.js";

import {
  successResponse,
  errorResponse
} from "../utils/response.js";

export async function handleConversations(
  request,
  env,
  userId
) {
  if (!userId) {
    return errorResponse(
      "Autentikasi diperlukan.",
      401,
      "UNAUTHORIZED"
    );
  }

  try {
    if (request.method === "GET") {
      const conversations = await getConversations(
        env,
        userId
      );

      return successResponse({ conversations });
    }

    if (request.method === "POST") {
      const body = await request.json();

      const title =
        typeof body.title === "string"
          ? body.title.trim().slice(0, 120)
          : "Percakapan Baru";

      const conversation = await createConversation(
        env,
        userId,
        title || "Percakapan Baru"
      );

      return successResponse({ conversation }, 201);
    }

    if (request.method === "DELETE") {
      const url = new URL(request.url);
      const conversationId = url.searchParams.get("id");

      if (!conversationId) {
        return errorResponse(
          "ID percakapan wajib diisi.",
          400,
          "VALIDATION_ERROR"
        );
      }

      const result = await deleteConversation(
        env,
        userId,
        conversationId
      );

      return successResponse(result);
    }

    return errorResponse(
      "Method tidak diizinkan.",
      405,
      "METHOD_NOT_ALLOWED"
    );

  } catch (error) {
    console.error("Conversation API Error:", error);

    return errorResponse(
      "Gagal memproses percakapan.",
      500,
      "CONVERSATION_ERROR"
    );
  }
}
