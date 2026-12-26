import { createUniversalWebSearchEngine } from "./universal-web-search-engine.js";
import { createKnowledgeEngine } from "./knowledge-engine.js";
import { createUniversalApiConnectorEngine } from "./universal-api-connector-engine.js";
import { createVerificationEngine } from "./verification-engine.js";
import { createIntelligentExplanationEngine } from "./intelligent-explanation-engine.js";

export class UniversalIntelligenceCore {
  constructor(engines = {}) {
    this.webSearch = engines.webSearch || createUniversalWebSearchEngine();
    this.knowledge = engines.knowledge || createKnowledgeEngine();
    this.apiConnector = engines.apiConnector || createUniversalApiConnectorEngine();
    this.verification = engines.verification || createVerificationEngine();
    this.explanation = engines.explanation || createIntelligentExplanationEngine();
  }

  async run({
    query = "",
    enableWebSearch = false,
    documents = [],
    connectorCall = null,
    language = "id",
    style = "structured",
    audienceMode = "chat",
    context = {},
  } = {}) {
    const trustedAuthId =
      context?.auth?.userId ??
      context?.session?.userId ??
      context?.verifiedUserId ??
      context?.userId;
    // Unidentified requests receive a one-request namespace. Never reuse a
    // Worker-isolate guest ID, which could mix knowledge across visitors.
    const trustedGuestId =
      context?.session?.guestId ??
      context?.guestSessionId ??
      `guest_${crypto.randomUUID()}`;
    const ownerId = trustedAuthId
      ? String(trustedAuthId)
      : `guest:${String(trustedGuestId)}`;

    const ingestedDocs = [];
    for (const doc of Array.isArray(documents) ? documents : []) {
      const { ownerId: _ignoredDocOwner, ...safeDoc } = doc || {};
      const ingested = await this.knowledge.ingestDocument({ ...safeDoc, ownerId });
      ingestedDocs.push(ingested);
    }
    const knowledgeRetrieval = await this.knowledge.retrieve(query, { topK: 4, ownerId });

    let searchResult = { ok: false, results: [], sources: [], warnings: [] };
    if (enableWebSearch && query) {
      searchResult = await this.webSearch.search(query, context);
    }

    let apiResult = null;
    if (connectorCall && connectorCall.connectorId) {
      apiResult = await this.apiConnector.invoke(
        connectorCall.connectorId,
        connectorCall.payload || {},
        context
      );
    }

    const verification = this.verification.verify({
      claimSummary: query,
      sources: searchResult.results || [],
      knowledgeMatches: knowledgeRetrieval.matches || [],
    });

    const combinedNotes = [
      knowledgeRetrieval.contextText ? `${knowledgeRetrieval.contextText}` : "",
      searchResult.results?.length
        ? searchResult.results
            .map((r) => `• ${r.title}${r.snippet ? `: ${r.snippet}` : ""}`)
            .join("\n")
        : "",
      apiResult?.ok && apiResult.data
        ? `API (${apiResult.connectorId}): ${typeof apiResult.data === "string" ? apiResult.data : JSON.stringify(apiResult.data).slice(0, 600)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const explanation = this.explanation.buildExplanation({
      topic: query || "Hasil Analisis",
      rawFindings: combinedNotes,
      verification,
      sources: searchResult.sources || [],
      language,
      style,
      audienceMode,
    });

    return {
      ok: true,
      audienceMode,
      ingestedDocs,
      knowledge: knowledgeRetrieval,
      search: searchResult,
      api: apiResult,
      verification,
      explanation,
    };
  }
}

export function createUniversalIntelligenceCore(engines) {
  return new UniversalIntelligenceCore(engines);
}
