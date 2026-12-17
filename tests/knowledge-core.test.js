import test from "node:test";
import assert from "node:assert/strict";
import { listKnowledgeDomains, searchKnowledge, buildKnowledgeContext, getKnowledgeCoreStatus } from "../src/core/knowledge-core.js";

test("knowledge core exposes a broad, structured domain catalog", () => {
  const domains = listKnowledgeDomains();
  assert.ok(domains.length >= 15);
  assert.ok(domains.every((item) => item.id && item.name && item.scope));
  assert.ok(domains.every((item) => item.sources.every((url) => url.startsWith("https://"))));
});

test("retrieval finds Indonesian and English topics with bounded results", () => {
  assert.ok(searchKnowledge("matematika probabilitas").some((item) => item.id === "mathematics"));
  assert.ok(searchKnowledge("cybersecurity privacy").some((item) => item.id === "cybersecurity"));
  assert.ok(searchKnowledge("pendidikan dan pembelajaran").some((item) => item.id === "education"));
  assert.ok(searchKnowledge("science", 100).length <= 10);
  assert.deepEqual(searchKnowledge(""), []);
});

test("knowledge context contains methods and honest source limitations", () => {
  const context = buildKnowledgeContext("analisis data dan statistik");
  assert.match(context, /GENERAL KNOWLEDGE METHOD/);
  assert.match(context, /Data & Analytics/);
  assert.match(context, /not evidence that the page was fetched/i);
  assert.equal(buildKnowledgeContext("qzxv-no-match"), "");
});

test("status accurately describes the current retrieval capability", () => {
  const status = getKnowledgeCoreStatus();
  assert.equal(status.mode, "curated_domain_index");
  assert.equal(status.capabilities.keywordRetrieval, true);
  assert.equal(status.capabilities.liveSourceFetch, false);
  assert.equal(status.capabilities.modelWeightTransfer, false);
});
