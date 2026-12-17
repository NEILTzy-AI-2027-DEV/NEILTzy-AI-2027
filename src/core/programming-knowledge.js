const KNOWLEDGE = [
  { id:"javascript", topic:"JavaScript", keywords:["javascript","js","ecmascript","node","promise","async","await"], summary:"Language fundamentals, modules, asynchronous programming, runtime behavior, and standard APIs.", docs:["https://developer.mozilla.org/en-US/docs/Web/JavaScript","https://nodejs.org/docs/latest/api/"] },
  { id:"typescript", topic:"TypeScript", keywords:["typescript","types","interface","generic","tsconfig"], summary:"Static typing, generics, narrowing, compiler configuration, and JavaScript interoperability.", docs:["https://www.typescriptlang.org/docs/"] },
  { id:"html-css", topic:"HTML & CSS", keywords:["html","css","responsive","accessibility","layout","flexbox","grid"], summary:"Semantic markup, accessible interfaces, responsive layout, CSS grid, flexbox, and browser rendering.", docs:["https://developer.mozilla.org/en-US/docs/Web/HTML","https://developer.mozilla.org/en-US/docs/Web/CSS"] },
  { id:"python", topic:"Python", keywords:["python","pip","venv","django","flask","fastapi"], summary:"Python syntax, packaging, environments, standard library, and common web frameworks.", docs:["https://docs.python.org/3/","https://packaging.python.org/"] },
  { id:"react", topic:"React", keywords:["react","jsx","hooks","component","next.js","nextjs"], summary:"Component architecture, hooks, state, rendering, server/client boundaries, and framework integration.", docs:["https://react.dev/learn","https://nextjs.org/docs"] },
  { id:"http-api", topic:"HTTP & API", keywords:["http","api","rest","fetch","cors","oauth","jwt","webhook"], summary:"HTTP semantics, REST design, authentication, CORS, pagination, validation, and API security.", docs:["https://developer.mozilla.org/en-US/docs/Web/HTTP","https://spec.openapis.org/oas/latest.html"] },
  { id:"sql-database", topic:"SQL & Databases", keywords:["sql","database","sqlite","d1","postgres","mysql","migration","query"], summary:"Relational modeling, parameterized queries, indexes, transactions, migrations, and data integrity.", docs:["https://www.sqlite.org/docs.html","https://developers.cloudflare.com/d1/"] },
  { id:"cloudflare", topic:"Cloudflare Workers", keywords:["cloudflare","workers","worker","wrangler","d1","kv","r2","durable objects"], summary:"Edge runtime, bindings, D1, KV, R2, Durable Objects, deployment, and observability.", docs:["https://developers.cloudflare.com/workers/","https://developers.cloudflare.com/workers/wrangler/"] },
  { id:"git", topic:"Git & GitHub", keywords:["git","github","branch","commit","pull request","merge","actions","ci"], summary:"Version control, safe branching, review workflows, CI, rollback, and release practices.", docs:["https://git-scm.com/doc","https://docs.github.com/en"] },
  { id:"security", topic:"Application Security", keywords:["security","xss","csrf","sql injection","secret","permission","auth","authentication"], summary:"Input validation, output encoding, least privilege, secret handling, session security, and threat modeling.", docs:["https://owasp.org/www-project-top-ten/","https://cheatsheetseries.owasp.org/"] },
  { id:"testing", topic:"Testing & Quality", keywords:["test","testing","unit","integration","e2e","vitest","node:test","regression"], summary:"Unit, integration, and end-to-end testing; fixtures; regression checks; and quality gates.", docs:["https://nodejs.org/api/test.html","https://vitest.dev/guide/"] },
  { id:"algorithms", topic:"Algorithms & Data Structures", keywords:["algorithm","data structure","big o","complexity","sort","search","graph","tree"], summary:"Complexity analysis, data structures, algorithms, and practical trade-offs.", docs:["https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"] }
];

export function listKnowledgeTopics() {
  return KNOWLEDGE.map(({ id, topic, summary, docs }) => ({ id, topic, summary, docs:[...docs] }));
}

export function searchProgrammingKnowledge(query, limit = 5) {
  const terms = String(query || "").toLowerCase().match(/[a-z0-9.+#_-]+/g) || [];
  if (!terms.length) return [];
  return KNOWLEDGE.map((item) => {
    const haystack = [item.topic, item.summary, ...item.keywords].join(" ").toLowerCase();
    const score = terms.reduce((total, term) => total + (item.keywords.some((key) => key === term) ? 3 : haystack.includes(term) ? 1 : 0), 0);
    return { item, score };
  }).filter(({ score }) => score > 0).sort((a,b) => b.score-a.score).slice(0, Math.max(1, Math.min(limit, 8)))
    .map(({ item, score }) => ({ id:item.id, topic:item.topic, summary:item.summary, docs:[...item.docs], score }));
}

export function buildProgrammingKnowledgeContext(message) {
  const matches = searchProgrammingKnowledge(message, 4);
  if (!matches.length) return "";
  return [
    "PROGRAMMING KNOWLEDGE CORE — CURATED OFFICIAL REFERENCES:",
    "Use the relevant topic summaries as orientation, prefer the official documentation links for version-specific details, and do not claim to have opened or verified a page unless a connected research tool actually retrieved it.",
    ...matches.map((item) => `- ${item.topic}: ${item.summary}\n  Official references: ${item.docs.join(" | ")}`)
  ].join("\n");
}
