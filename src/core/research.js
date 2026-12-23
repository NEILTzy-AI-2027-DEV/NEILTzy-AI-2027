const OFFICIAL_SOURCES = [
  { name: "Cloudflare Developers", url: "https://developers.cloudflare.com/", keywords: ["cloudflare", "workers", "wrangler", "d1"] },
  { name: "MDN Web Docs", url: "https://developer.mozilla.org/", keywords: ["javascript", "web", "http", "browser"] },
  { name: "Node.js Documentation", url: "https://nodejs.org/docs/latest/api/", keywords: ["node", "nodejs", "runtime"] },
  { name: "OWASP Cheat Sheet Series", url: "https://cheatsheetseries.owasp.org/", keywords: ["security", "authentication", "owasp"] },
  { name: "GitHub Docs", url: "https://docs.github.com/", keywords: ["github", "git", "actions", "ci"] }
];
const MAX_QUERY_LENGTH = 300;
const MAX_RESULTS = 10;

function safeHttpsUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const ip = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
      ip || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || !host.includes(".")) return null;
    return url;
  } catch { return null; }
}

export function getOfficialResearchSources(query = "") {
  const terms = String(query).toLowerCase();
  const ranked = OFFICIAL_SOURCES.map((source) => ({
    source,
    score: source.keywords.reduce((sum, keyword) => sum + (terms.includes(keyword) ? 1 : 0), 0)
  })).sort((a, b) => b.score - a.score);
  return ranked.filter((item) => !terms || item.score > 0).slice(0, 5)
    .map(({ source }) => ({ name: source.name, url: source.url, type: "official_reference" }));
}

export function getResearchProviderStatus(env = {}) {
  const endpoint = safeHttpsUrl(env.SEARXNG_BASE_URL);
  return {
    provider: "SearXNG",
    configured: Boolean(endpoint),
    mode: endpoint ? "live_search_with_official_fallback" : "official_reference_catalog",
    liveSearchAvailable: Boolean(endpoint),
    fallbackAvailable: true
  };
}

export async function searchResearch(query, env = {}, fetchImpl = globalThis.fetch) {
  if (typeof query !== "string" || !query.trim() || query.length > MAX_QUERY_LENGTH) {
    return { success: false, status: 400, error: "Query riset tidak valid." };
  }
  const endpoint = safeHttpsUrl(env.SEARXNG_BASE_URL);
  if (!endpoint || typeof fetchImpl !== "function") {
    return {
      success: true,
      mode: "official_reference_catalog",
      liveSearch: false,
      results: getOfficialResearchSources(query),
      note: "SearXNG belum dikonfigurasi; daftar ini adalah referensi resmi, bukan hasil pencarian langsung."
    };
  }

  endpoint.pathname = `${endpoint.pathname.replace(/\/+$/, "")}/search`;
  endpoint.search = new URLSearchParams({ q: query.trim(), format: "json", safesearch: "1" }).toString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetchImpl(endpoint.href, {
      method: "GET",
      redirect: "error",
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("search_provider_unavailable");
    const payload = await response.json();
    const results = Array.isArray(payload?.results) ? payload.results.slice(0, MAX_RESULTS) : [];
    const normalized = results.map((item) => {
      if (typeof item?.title !== "string" || typeof item?.url !== "string") return null;
      const url = safeHttpsUrl(item.url);
      if (!url) return null;
      return {
        title: item.title.slice(0, 240),
        url: url.href,
        snippet: typeof item.content === "string" ? item.content.slice(0, 1200) : "",
        source: url.hostname
      };
    }).filter(Boolean);
    return { success: true, mode: "searxng", liveSearch: true, results: normalized };
  } catch {
    return {
      success: true,
      mode: "official_reference_catalog",
      liveSearch: false,
      results: getOfficialResearchSources(query),
      note: "Penyedia pencarian tidak tersedia; digunakan katalog referensi resmi."
    };
  } finally {
    clearTimeout(timer);
  }
}
