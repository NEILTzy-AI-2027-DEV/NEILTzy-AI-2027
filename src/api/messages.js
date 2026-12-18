
import {
  saveMessage,
  getMessages
} from "../core/message-manager.js";

import {
  successResponse,
  errorResponse
} from "../utils/response.js";

export async function handleMessages(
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
      const url = new URL(request.url);
      const conversationId =
        url.searchParams.get("conversationId");

      if (!conversationId) {
        return errorResponse(
          "ID percakapan wajib diisi.",
          400,
          "VALIDATION_ERROR"
        );
      }

      const messages = await getMessages(
        env,
        userId,
        conversationId
      );

      return successResponse({ messages });
    }

    if (request.method === "POST") {
      const body = await request.json();

      // Klien hanya boleh menambahkan pesan pengguna.
      // Pesan assistant hanya boleh ditulis oleh jalur Chat server.
      if (body.role !== "user" || typeof body.content !== "string" || body.content.length > 12000) {
        return errorResponse("Pesan pengguna tidak valid.", 400, "VALIDATION_ERROR");
      }

      const result = await saveMessage(
        env,
        userId,
        body.conversationId,
        "user",
        body.content
      );

      return successResponse(result, 201);
    }

    return errorResponse(
      "Method tidak diizinkan.",
      405,
      "METHOD_NOT_ALLOWED"
    );

  } catch (error) {
    console.error("Messages API Error:", error);

    return errorResponse(
      "Gagal memproses pesan.",
      500,
      "MESSAGE_ERROR"
    );
  }
}
