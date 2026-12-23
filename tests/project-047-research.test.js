import test from "node:test";
import assert from "node:assert/strict";
import { getOfficialResearchSources, getResearchProviderStatus, searchResearch } from "../src/core/research.js";

test("research reports safe official-reference fallback when SearXNG is absent", async () => {
  const status = getResearchProviderStatus({});
  assert.equal(status.liveSearchAvailable, false);
  const result = await searchResearch("Cloudflare Workers", {});
  assert.equal(result.success, true);
  assert.equal(result.mode, "official_reference_catalog");
  assert.ok(result.results.some((item) => item.url.startsWith("https://developers.cloudflare.com/")));
});

test("research rejects invalid query and does not call fetch", async () => {
  let called = false;
  const result = await searchResearch(" ", { SEARXNG_BASE_URL: "https://search.example" }, async () => { called = true; });
  assert.equal(result.status, 400);
  assert.equal(called, false);
});

test("research filters unsafe result URLs and limits output", async () => {
  const result = await searchResearch("Cloudflare", { SEARXNG_BASE_URL: "https://search.example/" }, async () => Response.json({
    results: [
      { title: "Good", url: "https://developers.cloudflare.com/workers/", content: "official" },
      { title: "Bad", url: "http://127.0.0.1/private", content: "unsafe" },
      { title: "Bad credentials", url: "https://user:pass@example.org/", content: "unsafe" }
    ]
  }));
  assert.equal(result.mode, "searxng");
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].title, "Good");
});

test("official references are catalog entries, not misrepresented as fetched pages", () => {
  const results = getOfficialResearchSources("javascript");
  assert.ok(results.length > 0);
  assert.ok(results.every((item) => item.type === "official_reference"));
});
