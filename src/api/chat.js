import { runAI } from "../ai/engine.js";
import { buildSystemPrompt } from "../core/system-prompt.js";
import { buildVerifiedMathContext } from "../core/math-engine.js";
import { analyzeCodingIntent } from "../core/coding-intelligence.js";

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
    const baseMemory = typeof body.memoryContext === "string" ? body.memoryContext : "";

    if (typeof message !== "string" || !message.trim() || message.length > 12000) {
      return Response.json({ success: false, error: "Pesan tidak valid." }, { status: 400 });
    }

    const cleanMessage = message.trim();
    const mathContext = buildVerifiedMathContext(cleanMessage);
    const codingAnalysis = analyzeCodingIntent(cleanMessage);
    const effectiveMode = mode === "chat" && codingAnalysis.isErrorDebugging ? "debug" : mode;
    const memoryContext = [baseMemory, mathContext, codingAnalysis.guidance].filter(Boolean).join("\n\n");
    const systemPrompt = buildSystemPrompt({ userInstructions, memoryContext, mode: effectiveMode });

    const result = await runAI({ message: cleanMessage, env, preferredProvider, systemPrompt });
    return Response.json(result);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Kesalahan internal tidak diketahui.";
    console.error("Chat API error:", detail);

    // Pesan error dari engine/provider bersifat generik dan tidak memuat kredensial.
    // Kembalikan status yang membedakan konfigurasi kosong dari kegagalan provider.
    const noProvider = detail.includes("Tidak ada AI provider");
    return Response.json({
      success: false,
      error: noProvider
        ? "Belum ada AI provider yang terhubung. Admin perlu mengatur GEMINI_API_KEY, OPENAI_API_KEY, atau binding AI di Cloudflare."
        : detail || "NEILTzy gagal memproses pesan.",
      code: noProvider ? "NO_PROVIDER_CONFIGURED" : "AI_PROVIDER_FAILED",
      platform: "NEILTzy AI 2027"
    }, { status: noProvider ? 503 : 502 });
  }
}
