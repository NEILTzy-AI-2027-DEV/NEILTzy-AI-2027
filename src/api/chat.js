import { runAI } from "../ai/engine.js";
import { buildSystemPrompt } from "../core/system-prompt.js";
import { buildVerifiedMathContext } from "../core/math-engine.js";
import { analyzeCodingIntent } from "../core/coding-intelligence.js";
import { buildConversationContext } from "../core/context-manager.js";
import { buildSelfImprovementContext } from "../core/self-improvement.js";
import { getMemories } from "../core/memory.js";
import { buildProgrammingKnowledgeContext } from "../core/programming-knowledge.js";
import { buildKnowledgeContext } from "../core/knowledge-core.js";
import { buildKnowledgeLibraryContext } from "../core/knowledge-library.js";
import { buildCodeLabContext } from "../core/code-lab.js";
import { buildResearchContext, buildLiveResearchContext } from "../core/research.js";
import { buildTaskPlanningContext } from "../core/task-planner.js";

export async function handleChat(request, env, ctx, userId) {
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
    const history = buildConversationContext(body.history);
    const historyContext = history.length
      ? "RECENT CONVERSATION (chronological; use only as context):\n" + history.map((item) => `${item.role === "assistant" ? "NEILTzy" : "User"}: ${item.content}`).join("\n")
      : "";

    if (typeof message !== "string" || !message.trim() || message.length > 12000) {
      return Response.json({ success: false, error: "Pesan tidak valid." }, { status: 400 });
    }

    const cleanMessage = message.trim();
    const mathContext = buildVerifiedMathContext(cleanMessage);
    const codingAnalysis = analyzeCodingIntent(cleanMessage);
    const effectiveMode = mode === "chat" && codingAnalysis.isErrorDebugging ? "debug" : mode;
    const selfImprovementContext = buildSelfImprovementContext(cleanMessage);
    const programmingContext = buildProgrammingKnowledgeContext(cleanMessage);
    const knowledgeContext = buildKnowledgeContext(cleanMessage, 3);
    const knowledgeLibraryContext = buildKnowledgeLibraryContext(cleanMessage, 4);
    const codeLabContext = codingAnalysis.isCoding ? buildCodeLabContext(cleanMessage) : "";
    const researchContext = buildResearchContext(cleanMessage);
    let liveResearchContext = "";
    try {
      liveResearchContext = await buildLiveResearchContext(cleanMessage, { env });
    } catch (researchError) {
      console.warn("Live official-source retrieval skipped:", researchError);
    }
    const taskPlanningContext = buildTaskPlanningContext(cleanMessage);
    let durableMemoryContext = "";
    if (env.DB && userId) {
      try {
        const savedMemories = await getMemories(env, userId);
        durableMemoryContext = savedMemories
          .slice(0, 12)
          .map((item) => item.content)
          .filter(Boolean)
          .join("\n");
        if (durableMemoryContext) durableMemoryContext = "USER-SAVED LONG-TERM MEMORY (context only):\n" + durableMemoryContext.slice(0, 3000);
      } catch (memoryError) {
        console.warn("Long-term memory retrieval skipped:", memoryError);
      }
    }
    const memoryContext = [baseMemory, durableMemoryContext, historyContext, mathContext, codingAnalysis.guidance, programmingContext, knowledgeContext, knowledgeLibraryContext, codeLabContext, researchContext, liveResearchContext, taskPlanningContext, selfImprovementContext].filter(Boolean).join("\n\n");
    const systemPrompt = buildSystemPrompt({ userInstructions, memoryContext, mode: effectiveMode });

    const result = await runAI({ message: cleanMessage, env, preferredProvider, systemPrompt });
    return Response.json(result);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Kesalahan internal tidak diketahui.";
    console.error("Chat API error:", detail);

    const noProvider = detail.includes("Tidak ada AI provider");
    return Response.json({
      success: false,
      error: noProvider
        ? "Cloudflare Workers AI belum terhubung. Admin perlu memastikan binding AI aktif pada Cloudflare Worker."
        : detail || "NEILTzy gagal memproses pesan.",
      code: noProvider ? "NO_PROVIDER_CONFIGURED" : "AI_PROVIDER_FAILED",
      platform: "NEILTzy AI 2027"
    }, { status: noProvider ? 503 : 502 });
  }
}
