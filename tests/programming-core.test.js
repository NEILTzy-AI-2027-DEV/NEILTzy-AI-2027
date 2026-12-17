import test from "node:test";
import assert from "node:assert/strict";
import { searchProgrammingKnowledge, buildProgrammingKnowledgeContext } from "../src/core/programming-knowledge.js";
import { inspectCode, buildCodeLabContext } from "../src/core/code-lab.js";
import { getResearchSources, normalizeResearchResult } from "../src/core/research.js";
import { authorizeToolCall, listRegisteredTools } from "../src/core/tool-registry.js";
import { createImprovementProposal } from "../src/core/improvement-cycle.js";

test("programming knowledge finds relevant official references", () => {
  const results = searchProgrammingKnowledge("debug JavaScript async code", 4);
  assert.ok(results.some((item) => item.id === "javascript"));
  assert.ok(results[0].docs.every((url) => url.startsWith("https://")));
  assert.match(buildProgrammingKnowledgeContext("Cloudflare Workers D1"), /Cloudflare Workers/);
});

test("code lab performs static inspection without executing submitted code", () => {
  const result = inspectCode('const apiKey = "123456789secret"; element.innerHTML = input;', "javascript");
  assert.equal(result.valid, true);
  assert.equal(result.executed, false);
  assert.ok(result.findings.some((item) => item.id === "hardcoded-secret"));
  assert.ok(result.findings.some((item) => item.id === "unsafe-html"));
  assert.match(buildCodeLabContext(), /Never execute user-supplied code/);
});

test("research catalog returns official sources and rejects unsafe URLs", () => {
  assert.ok(getResearchSources("Cloudflare Workers").some((item) => item.id === "cloudflare"));
  assert.equal(normalizeResearchResult({ title:"bad", url:"javascript:alert(1)" }), null);
  assert.equal(normalizeResearchResult({ title:"docs", url:"https://developer.mozilla.org/" }).source, "developer.mozilla.org");
});

test("tool registry requires least-privilege permission and explicit approval for high risk", () => {
  assert.ok(listRegisteredTools().length >= 5);
  assert.equal(authorizeToolCall("knowledge.search", ["read:knowledge"]).allowed, true);
  assert.equal(authorizeToolCall("production.deploy", ["deploy:approved"]).reason, "explicit_approval_required");
  assert.equal(authorizeToolCall("production.deploy", ["deploy:approved"], true).allowed, true);
  assert.equal(authorizeToolCall("unknown.tool", ["*"]).allowed, false);
});

test("improvement proposals require measurable acceptance and rollback plans", () => {
  const incomplete = createImprovementProposal({ observedWeakness:"slow retrieval" });
  assert.equal(incomplete.valid, false);
  const complete = createImprovementProposal({
    observedWeakness:"slow retrieval",
    expectedBenefit:"lower response latency",
    smallestSafeChange:"add a bounded index",
    acceptanceTests:["measure p95 latency","run retrieval regression tests"],
    rollbackPlan:"revert the index migration"
  });
  assert.equal(complete.valid, true);
  assert.equal(complete.proposal.requiresOwnerApproval, true);
});
