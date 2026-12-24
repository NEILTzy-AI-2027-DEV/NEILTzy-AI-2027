import test from "node:test";
import assert from "node:assert/strict";

import { createUniversalWebSearchEngine } from "../src/core/universal-web-search-engine.js";
import { createKnowledgeEngine } from "../src/core/knowledge-engine.js";
import { createUniversalApiConnectorEngine } from "../src/core/universal-api-connector-engine.js";
import { createVerificationEngine } from "../src/core/verification-engine.js";
import { createIntelligentExplanationEngine } from "../src/core/intelligent-explanation-engine.js";
import { createUniversalIntelligenceCore } from "../src/core/universal-intelligence-core.js";

test("1. Universal Web Search mengembalikan hasil & tautan sumber secara modular", async () => {
  const search = createUniversalWebSearchEngine();
  search.registerProvider("mock-public", async ({ query }) => [
    {
      title: `Hasil untuk ${query}`,
      url: "https://example.org/artikel-publik",
      snippet: "Informasi publik terstruktur untuk pengujian.",
      source: "example.org",
      publishedAt: "2026-12-24",
    },
  ]);

  const res = await search.search("NEILTzy AI 2027");
  assert.equal(res.ok, true);
  assert.equal(res.provider, "mock-public");
  assert.equal(res.sources.length, 1);
  assert.equal(res.sources[0].url, "https://example.org/artikel-publik");
});

test("2. Knowledge Engine memproses dokumen & melakukan retrieval konteks (RAG foundation)", () => {
  const ke = createKnowledgeEngine();
  const ing = ke.ingestDocument({
    name: "panduan-dashboard.txt",
    content: "Dashboard NEILTzy menampilkan metrik sesi, status konektor, dan ringkasan pengetahuan terverifikasi.",
  });
  assert.equal(ing.ok, true);
  assert.ok(ing.chunksAdded >= 1);

  const blocked = ke.ingestDocument({ name: "script.exe", content: "binary" });
  assert.equal(blocked.ok, false);

  const ret = ke.retrieve("metrik dashboard");
  assert.ok(ret.matches.length >= 1);
  assert.ok(ret.contextText.includes("Dashboard NEILTzy"));
});

test("3. Universal API Connector menjaga permission, timeout, rate limit & sanitasi error", async () => {
  const conn = createUniversalApiConnectorEngine({ timeoutMs: 50, maxCallsPerMinute: 2 });
  conn.registerConnector({
    id: "restricted-api",
    allowedScopes: ["admin:read"],
    execute: async () => ({ status: "ok" }),
  });
  conn.registerConnector({
    id: "slow-api",
    allowedScopes: ["*"],
    timeoutMs: 30,
    execute: async ({ signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        setTimeout(() => reject(new Error("token=secret123")), 200);
      }),
  });

  const denied = await conn.invoke("restricted-api", {}, { grantedScopes: ["guest:read"] });
  assert.equal(denied.ok, false);
  assert.equal(denied.code, "PERMISSION_DENIED");

  const timedOut = await conn.invoke("slow-api", {}, { grantedScopes: ["*"] });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.code, "TIMEOUT");
  assert.equal(timedOut.error.includes("secret123"), false);

  // Uji rate limit pada konektor normal
  conn.registerConnector({
    id: "fast-api",
    allowedScopes: ["*"],
    maxCallsPerMinute: 1,
    execute: async () => "ok",
  });
  const first = await conn.invoke("fast-api");
  const second = await conn.invoke("fast-api");
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(second.code, "RATE_LIMITED");
});

test("4. Verification Engine menandai klaim tanpa bukti & memeriksa kredibilitas sumber", () => {
  const ver = createVerificationEngine();
  const unverified = ver.verify({ claimSummary: "Klaim tanpa sumber", sources: [] });
  assert.equal(unverified.hasEvidence, false);
  assert.equal(unverified.allowCertaintyClaim, false);
  assert.ok(unverified.unverifiedNotes.length >= 1);

  const verified = ver.verify({
    claimSummary: "Dokumentasi resmi",
    sources: [
      { title: "Docs A", url: "https://cloudflare.com/docs", source: "cloudflare.com", publishedAt: "2026-12-01" },
      { title: "Docs B", url: "https://github.com/org/repo", source: "github.com", publishedAt: "2026-12-02" },
    ],
  });
  assert.equal(verified.hasEvidence, true);
  assert.equal(verified.confidence, "high");
  assert.equal(verified.allowCertaintyClaim, true);
});

test("5. Intelligent Explanation Engine mendukung bahasa, mode dashboard/chat & sitasi", () => {
  const exp = createIntelligentExplanationEngine();
  const out = exp.buildExplanation({
    topic: "Arsitektur Inti",
    rawFindings: "Semua modul berjalan terpisah dan terukur.",
    verification: { confidence: "high", conflicts: [], unverifiedNotes: [] },
    sources: [{ title: "Referensi", url: "https://example.org/ref" }],
    language: "id",
    style: "step-by-step",
    audienceMode: "dashboard",
  });
  assert.equal(out.ok, true);
  assert.ok(out.text.includes("Ringkasan Dashboard"));
  assert.ok(out.text.includes("[Referensi](https://example.org/ref)"));
});

test("6. Orkestrator Universal Intelligence Core menggabungkan 5 mesin untuk chat & dashboard", async () => {
  const search = createUniversalWebSearchEngine();
  search.registerProvider("test-web", async () => [
    { title: "Update Sistem", url: "https://example.org/update", snippet: "Status normal", source: "example.org" },
  ]);

  const core = createUniversalIntelligenceCore({ webSearch: search });
  const result = await core.run({
    query: "status sistem dashboard",
    enableWebSearch: true,
    documents: [{ name: "catatan.txt", content: "Catatan status sistem dashboard berjalan normal." }],
    audienceMode: "dashboard",
  });

  assert.equal(result.ok, true);
  assert.equal(result.audienceMode, "dashboard");
  assert.ok(result.explanation.text.includes("Ringkasan Dashboard"));
});

test("7. Integrasi prepareSystemRequestWithCore dengan UniversalIntelligenceCore menjaga mode chat & dashboard", async () => {
  const { prepareSystemRequestWithCore } = await import("../src/orchestration/system-orchestrator.js");
  const assert = await import("node:assert/strict");
  assert.equal(typeof prepareSystemRequestWithCore, "function");

  const chatOut = await prepareSystemRequestWithCore({ message: "Halo NEILTzy", mode: "chat" });
  assert.ok(chatOut && typeof chatOut === "object");
  assert.ok(chatOut.universalCore);
  assert.equal(chatOut.universalCore.audienceMode, "chat");

  const dashOut = await prepareSystemRequestWithCore({ message: "Ringkasan status", mode: "dashboard" });
  assert.ok(dashOut && typeof dashOut === "object");
  assert.ok(dashOut.universalCore);
  assert.equal(dashOut.universalCore.audienceMode, "dashboard");
});
