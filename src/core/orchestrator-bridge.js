import { createUniversalIntelligenceCore } from "./universal-intelligence-core.js";

const sharedCore = createUniversalIntelligenceCore();

export function getSharedUniversalCore() {
  return sharedCore;
}

export async function enrichWithUniversalCore(prepared = {}, options = {}) {
  const base = prepared && typeof prepared === "object" ? prepared : {};
  const message = typeof options.message === "string" ? options.message : base.message || "";
  const mode = options.mode || base.mode || "chat";

  try {
    const coreOutput = await sharedCore.run({
      query: message,
      enableWebSearch: Boolean(options.enableWebSearch),
      documents: Array.isArray(options.documents) ? options.documents : [],
      connectorCall: options.connectorCall || null,
      language: options.language || "id",
      style: options.style || "structured",
      audienceMode: mode === "dashboard" ? "dashboard" : "chat",
      context: options.context || {},
    });

    return {
      ...base,
      mode,
      universalCore: {
        ok: coreOutput.ok,
        audienceMode: coreOutput.audienceMode,
        verification: coreOutput.verification,
        explanation: coreOutput.explanation,
        sources: coreOutput.search?.sources || [],
        knowledgeMatchesCount: coreOutput.knowledge?.matches?.length || 0,
      },
    };
  } catch (err) {
    return {
      ...base,
      mode,
      universalCore: {
        ok: false,
        error: err?.message || "Universal Intelligence Core fallback aktif.",
        verification: null,
        explanation: null,
        sources: [],
        knowledgeMatchesCount: 0,
      },
    };
  }
}
