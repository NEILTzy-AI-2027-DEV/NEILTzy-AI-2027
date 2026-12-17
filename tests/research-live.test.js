import test from "node:test";
import assert from "node:assert/strict";
import { buildResearchContext, buildLiveResearchContext, fetchOfficialResearchSources, getResearchStatus, normalizeResearchResult, searchPublicWeb } from "../src/core/research.js";

function fakeResponse(body, options = {}) {
  return new Response(body, { status:options.status || 200, headers:{ "content-type":options.contentType || "text/html; charset=utf-8" } });
}

test("research catalog recommends official sources and labels discovery links honestly", () => {
  const context = buildResearchContext("latest javascript documentation");
  assert.match(context, /MDN Web Docs/);
  assert.match(context, /not proof that their contents were fetched/i);
});

test("normalization rejects non-HTTPS and non-allowlisted URLs", () => {
  assert.equal(normalizeResearchResult({title:"bad",url:"http://developer.mozilla.org/"}), null);
  assert.equal(normalizeResearchResult({title:"bad",url:"http://example.com/"}), null);
  assert.equal(normalizeResearchResult({title:"bad",url:"https://localhost/"}), null);
  assert.equal(normalizeResearchResult({title:"bad",url:"https://127.0.0.1/"}), null);
  assert.equal(normalizeResearchResult({title:"bad",url:"https://user:pass@example.com/"}), null);
  assert.equal(normalizeResearchResult({title:"valid",url:"https://example.com/"}).source, "example.com");
  assert.equal(normalizeResearchResult({title:"ok",url:"https://developer.mozilla.org/"}).source, "developer.mozilla.org");
});

test("live research fetches bounded official pages only when user asks for research", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({url,init});
    return fakeResponse("<html><title>Official Docs</title><script>ignore me</script><h1>JavaScript guide</h1><p>Current API documentation.</p></html>");
  };
  const results = await fetchOfficialResearchSources("latest javascript docs", {fetchImpl});
  assert.ok(results.length > 0 && results.length <= 2);
  assert.ok(calls.every((call) => call.init.redirect === "manual" && call.init.method === "GET"));
  assert.ok(results.every((item) => new URL(item.url).protocol === "https:"));
  assert.match(results[0].snippet, /JavaScript guide/);
  assert.doesNotMatch(results[0].snippet, /ignore me/);
});

test("live research skips unrelated chat and rejects redirects or unsupported content", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return fakeResponse("redirect", {status:302}); };
  assert.deepEqual(await fetchOfficialResearchSources("halo apa kabar", {fetchImpl}), []);
  assert.deepEqual(await fetchOfficialResearchSources("latest javascript docs", {fetchImpl}), []);
  assert.ok(calls <= 2);
});

test("live research context cites only pages actually fetched and reports capability limits", async () => {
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

test("public web search uses bounded results and validates external HTTPS links", async () => {
  let calls = 0;
  const results = await searchPublicWeb("latest AI research", {
    apiKey:"test-key",
    fetchImpl:async (url, init) => {
      calls++;
      assert.match(url, /api.search.brave.com/);
      assert.equal(init.headers["X-Subscription-Token"], "test-key");
      return Response.json({web:{results:[
        {title:"Valid result",url:"https://example.org/article",description:"Public snippet"},
        {title:"Unsafe result",url:"http://example.org/",description:"not allowed"},
        {title:"Local result",url:"https://127.0.0.1/",description:"not allowed"}
      ]}});
    }
  });
  assert.equal(calls,1);
  assert.equal(results.length,1);
  assert.equal(results[0].source,"example.org");
});

test("public web search retries transient failures once and never loops indefinitely", async () => {
  let calls = 0;
  const results = await searchPublicWeb("latest AI", {
    apiKey:"test-key",
    fetchImpl:async () => {
      calls++;
      return new Response("busy",{status:503});
    }
  });
  assert.deepEqual(results,[]);
  assert.equal(calls,2);
});

test("public web search is disabled without an API key and status reports the dependency", async () => {
  let calls = 0;
  assert.deepEqual(await searchPublicWeb("latest AI",{fetchImpl:async()=>{calls++;return Response.json({});}}),[]);
  assert.equal(calls,0);
  assert.equal(getResearchStatus().capabilities.generalWebSearch,false);
  assert.equal(getResearchStatus({apiKey:"configured"}).capabilities.generalWebSearch,true);
});

test("live research context uses public search snippets when provider is configured", async () => {
  const context = await buildLiveResearchContext("latest AI research", {
    apiKey:"test-key",
    fetchImpl:async()=>Response.json({web:{results:[
      {title:"Research paper",url:"https://example.org/paper",description:"A useful public search snippet."}
    ]}})
  });
  assert.match(context,/LIVE PUBLIC-WEB SEARCH RESULTS/);
  assert.ok(context.includes("https://example.org/paper"));
  assert.match(context,/not the entire internet/);
});
