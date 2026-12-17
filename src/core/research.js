const SOURCES = [
  { id:"mdn", name:"MDN Web Docs", topics:["javascript","html","css","web api","http"], url:"https://developer.mozilla.org/" },
  { id:"node", name:"Node.js Documentation", topics:["node","javascript","runtime","testing"], url:"https://nodejs.org/docs/latest/api/" },
  { id:"typescript", name:"TypeScript Handbook", topics:["typescript","types"], url:"https://www.typescriptlang.org/docs/" },
  { id:"react", name:"React Documentation", topics:["react","components","hooks"], url:"https://react.dev/learn" },
  { id:"python", name:"Python Documentation", topics:["python"], url:"https://docs.python.org/3/" },
  { id:"cloudflare", name:"Cloudflare Developers", topics:["workers","wrangler","d1","cloudflare"], url:"https://developers.cloudflare.com/" },
  { id:"owasp", name:"OWASP Cheat Sheet Series", topics:["security","authentication","web security"], url:"https://cheatsheetseries.owasp.org/" },
  { id:"github", name:"GitHub Docs", topics:["git","github","actions","ci"], url:"https://docs.github.com/en" }
];

export function getResearchSources(topic = "") {
  const q = String(topic).toLowerCase();
  const ranked = SOURCES.map((source) => ({ source, score: source.topics.reduce((n,t) => n + (q.includes(t) ? 2 : 0), 0) }));
  return ranked.sort((a,b) => b.score-a.score).filter(({score}) => !q || score > 0).slice(0,6).map(({source}) => ({...source,topics:[...source.topics]}));
}

export function normalizeResearchResult(result) {
  if (!result || typeof result.title !== "string" || typeof result.url !== "string") return null;
  try {
    const url = new URL(result.url);
    if (url.protocol !== "https:") return null;
    return { title:result.title.slice(0,240), url:url.href, snippet:typeof result.snippet === "string" ? result.snippet.slice(0,1200) : "", source:typeof result.source === "string" ? result.source.slice(0,120) : url.hostname };
  } catch { return null; }
}

export function buildResearchContext(message) {
  const sources = getResearchSources(message);
  if (!sources.length) return "";
  return [
    "SOURCE-AWARE RESEARCH GUIDANCE:",
    "For claims that depend on current versions or changing APIs, verify against official sources and cite the exact pages actually retrieved. The links below are discovery starting points, not proof that their contents were fetched in this request.",
    ...sources.map((source) => `- ${source.name}: ${source.url}`)
  ].join("\n");
}
