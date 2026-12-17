import test from "node:test";
import assert from "node:assert/strict";
import { buildResearchContext, buildLiveResearchContext, fetchOfficialResearchSources, getResearchStatus, normalizeResearchResult, searchPublicWeb } from "../src/core/research.js";

function fakeResponse(body, options = {}) {
  return new Response(body, { status: options.status || 200, headers: { "content-type": options.contentType || "text/html; charset=utf-8" } });
}

test("research catalog recommends official sources and labels discovery links honestly", () => {
  const context = buildResearchContext("latest javascript documentation");
  assert.match(context, /MDN Web Docs/);
  assert.match(context, /not proof that their contents were fetched/i);
});

test("normalization rejects unsafe URLs and accepts public HTTPS results", () => {
  for (const url of ["http://example.com/", "https://localhost/", "https://127.0.0.1/", "https://user:pass@example.com/", "https://example.com:8443/"]) {
    assert.equal(normalizeResearchResult({ title: "unsafe", url }), null);
  }
  assert.equal(normalizeResearchResult({ title: "valid", url: "https://example.com/" }).source, "example.com");
});

test("official documentation fallback fetches bounded allowlisted sources only for research intent", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return fakeResponse("<html><title>Official Docs</title><script>ignore me</script><h1>JavaScript guide</h1><p>Current API documentation.</p></html>");
  };
  const results = await fetchOfficialResearchSources("latest javascript docs", { fetchImpl });
  assert.ok(results.length > 0 && results.length <= 2);
  assert.ok(calls.every((call) => call.init.redirect === "manual" && call.init.method === "GET"));
  assert.ok(results.every((item) => new URL(item.url).protocol === "https:"));
  assert.match(results[0].snippet, /JavaScript guide/);
  assert.doesNotMatch(results[0].snippet, /ignore me/);
});

test("official documentation fallback skips unrelated chat and rejects redirects", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return fakeResponse("redirect", { status: 302 }); };
  assert.deepEqual(await fetchOfficialResearchSources("halo apa kabar", { fetchImpl }), []);
  assert.deepEqual(await fetchOfficialResearchSources("latest javascript docs", { fetchImpl }), []);
  assert.ok(calls <= 2);
});

test("live research uses official fallback and reports general search unavailable when unconfigured", async () => {
  const context = await buildLiveResearchContext("latest javascript docs", {
    fetchImpl: async () => fakeResponse("<title>Docs</title><p>Retrieved official content.</p>")
  });
  assert.match(context, /LIVE OFFICIAL-SOURCE RETRIEVAL/);
  assert.match(context, /URL: https:\/\//);
  assert.match(context, /not imply broad web search/);
  const status = getResearchStatus();
  assert.equal(status.capabilities.liveSourceFetch, true);
  assert.equal(status.capabilities.generalWebSearch, false);
  assert.equal(status.capabilities.arbitraryUrlFetch, false);
});

test("SearXNG search uses HTTPS JSON endpoint, bounded results, and validates result URLs", async () => {
  let calls = 0;
  const results = await searchPublicWeb("latest AI research", {
    baseUrl: "https://search.example.org/",
    fetchImpl: async (url, init) => {
      calls++;
      assert.match(url, /^https:\/\/search\.example\.org\/search\?/);
      assert.match(url, /format=json/);
      assert.equal(init.headers.Accept, "application/json");
      return Response.json({ results: [
        { title: "Valid result", url: "https://example.org/article", content: "Public snippet" },
        { title: "Unsafe result", url: "http://example.org/", content: "not allowed" },
        { title: "Local result", url: "https://127.0.0.1/", content: "not allowed" }
      ] });
    }
  });
  assert.equal(calls, 1);
  assert.equal(results.length, 1);
  assert.equal(results[0].source, "example.org");
});

test("SearXNG retries transient failures once and never loops indefinitely", async () => {
  let calls = 0;
  const results = await searchPublicWeb("latest AI", {
    baseUrl: "https://search.example.org",
    fetchImpl: async () => { calls++; return new Response("busy", { status: 503 }); }
  });
  assert.deepEqual(results, []);
  assert.equal(calls, 2);
});

test("SearXNG is disabled without a configured HTTPS instance", async () => {
  let calls = 0;
  for (const baseUrl of [undefined, "http://search.example.org", "https://localhost"]) {
    assert.deepEqual(await searchPublicWeb("latest AI", { baseUrl, fetchImpl: async () => { calls++; return Response.json({}); } }), []);
  }
  assert.equal(calls, 0);
  assert.equal(getResearchStatus().capabilities.generalWebSearch, false);
  assert.equal(getResearchStatus({ baseUrl: "https://search.example.org" }).capabilities.generalWebSearch, true);
});

test("live research context uses SearXNG snippets when configured", async () => {
  const context = await buildLiveResearchContext("latest AI research", {
    baseUrl: "https://search.example.org",
    fetchImpl: async () => Response.json({ results: [
      { title: "Research paper", url: "https://example.org/paper", content: "A useful public search snippet." }
    ] })
  });
  assert.match(context, /LIVE PUBLIC-WEB SEARCH RESULTS/);
  assert.ok(context.includes("https://example.org/paper"));
  assert.match(context, /Search coverage depends on the SearXNG instance/);
});
