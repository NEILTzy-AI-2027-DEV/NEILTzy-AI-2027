
import { runAI } from "../ai/engine.js";
import { buildSystemIdentity } from "../core/identity.js";

export async function handleChat(request, env, ctx) {
  if (request.method !== "POST") {
    return Response.json(
      { success: false, error: "Method not allowed" },
      { status: 405 }
    );
  }

  try {
    const body = await request.json();

    const message = body.message;
    const preferredProvider = body.provider;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 12000
    ) {
      return Response.json(
        { success: false, error: "Pesan tidak valid." },
        { status: 400 }
      );
    }

    const result = await runAI({
      message: message.trim(),
      env,
      preferredProvider,
      systemPrompt: buildSystemIdentity()
    });

    return Response.json(result);

  } catch (error) {
    console.error("Chat API error:", error);

    return Response.json(
      {
        success: false,
        error: "NEILTzy gagal memproses pesan."
      },
      { status: 500 }
    );
  }
}
