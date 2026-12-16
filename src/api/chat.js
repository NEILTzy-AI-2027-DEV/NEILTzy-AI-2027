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
    console.error("Chat API error:", error);
    return Response.json({ success: false, error: "NEILTzy gagal memproses pesan." }, { status: 500 });
  }
}
