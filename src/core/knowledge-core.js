/**
 * NEILTzy Knowledge Core
 * Curated domain map and reasoning practices. This is a retrieval index,
 * not a claim that the model contains or has fetched every referenced source.
 */

const DOMAINS = [
  { id:"mathematics", name:"Mathematics & Statistics", terms:["mathematics","math","matematika","aljabar","kalkulus","geometri","statistik","probabilitas","probability","calculus"], scope:"Arithmetic, algebra, geometry, calculus, probability, statistics, units, estimation, and quantitative reasoning.", method:"Define variables and units; choose a valid method; calculate deterministically where possible; check dimensions, boundary cases, and independent estimates.", sources:["https://www.khanacademy.org/math","https://www.nist.gov/pml/owm"] },
  { id:"science", name:"Natural Sciences", terms:["science","sains","fisika","physics","kimia","chemistry","biologi","biology","astronomy","astronomi","climate","iklim"], scope:"Physics, chemistry, biology, earth science, astronomy, scientific models, and evidence.", method:"Separate observation from hypothesis; identify controls and confounders; prefer reproducible evidence and established scientific consensus; state uncertainty.", sources:["https://www.nasa.gov/","https://www.nationalacademies.org/"] },
  { id:"computer-science", name:"Computer Science & Algorithms", terms:["computer science","ilmu komputer","algoritma","algorithm","data structure","struktur data","complexity","kompleksitas","machine learning","ai","artificial intelligence","kecerdasan buatan"], scope:"Algorithms, data structures, complexity, operating systems, networks, compilers, AI/ML concepts, and computational thinking.", method:"Specify inputs, outputs, invariants, complexity, failure modes, and test cases; distinguish theoretical capability from deployed implementation.", sources:["https://cs50.harvard.edu/","https://developers.google.com/machine-learning/crash-course"] },
  { id:"software-engineering", name:"Software Engineering", terms:["software","rekayasa perangkat lunak","architecture","arsitektur","programming","pemrograman","debug","testing","unit test","ci cd","devops"], scope:"Requirements, modular architecture, APIs, version control, testing, observability, reliability, and maintainability.", method:"Inspect before editing; make the smallest reversible change; test behavior and regressions; document assumptions, deployment status, and rollback.", sources:["https://martinfowler.com/","https://12factor.net/","https://owasp.org/www-project-top-ten/"] },
  { id:"cybersecurity", name:"Cybersecurity & Privacy", terms:["security","keamanan","cybersecurity","siber","privacy","privasi","encryption","enkripsi","authentication","autentikasi","authorization","otorisasi"], scope:"Threat modeling, identity, access control, secure data handling, cryptography concepts, privacy, and incident response.", method:"Apply least privilege and defense in depth; validate untrusted input; never expose secrets; assess threat actor, asset, impact, and mitigations.", sources:["https://owasp.org/www-project-top-ten/","https://www.nist.gov/cyberframework"] },
  { id:"data", name:"Data & Analytics", terms:["data","analytics","analitik","database","basis data","sql","visualization","visualisasi","dashboard","machine learning","dataset"], scope:"Data modeling, collection quality, SQL, descriptive statistics, visualization, experimentation, and responsible ML evaluation.", method:"Check provenance, missingness, sampling bias, definitions, and units; distinguish correlation from causation; reproduce calculations.", sources:["https://www.sqlite.org/docs.html","https://pandas.pydata.org/docs/","https://www.nist.gov/itl/ai-risk-management-framework"] },
  { id:"research", name:"Research & Information Literacy", terms:["research","riset","penelitian","literature review","tinjauan pustaka","source","sumber","fact check","verifikasi fakta","evidence","bukti"], scope:"Question framing, literature search, source evaluation, evidence synthesis, citations, and research ethics.", method:"Prefer primary and official sources; record dates and methods; triangulate material claims; distinguish evidence, inference, and unknowns.", sources:["https://www.cochranelibrary.com/","https://www.crossref.org/","https://www.loc.gov/"] },
  { id:"language", name:"Language & Communication", terms:["language","bahasa","writing","menulis","grammar","tata bahasa","translation","terjemahan","communication","komunikasi","rhetoric"], scope:"Reading comprehension, grammar, translation, technical writing, argumentation, and cross-cultural communication.", method:"Preserve intent and terminology; adapt register to audience; check ambiguity, factual claims, and exact names; avoid false fluency.", sources:["https://www.merriam-webster.com/","https://www.deepl.com/en/translator"] },
  { id:"history", name:"History & Society", terms:["history","sejarah","civilization","peradaban","society","masyarakat","culture","budaya","geography","geografi"], scope:"Historical methods, chronology, institutions, geography, culture, and social change.", method:"Use contextualized primary sources where possible; compare perspectives; avoid anachronism; distinguish documented events from contested interpretations.", sources:["https://www.britannica.com/","https://www.loc.gov/"] },
  { id:"economics", name:"Economics & Business", terms:["economics","ekonomi","business","bisnis","finance","keuangan","market","pasar","accounting","akuntansi","management","manajemen"], scope:"Micro/macro economics, markets, accounting, strategy, operations, and organizational decision-making.", method:"State assumptions and time horizon; distinguish nominal/real values; test sensitivity; disclose uncertainty and conflicts; do not present projections as guarantees.", sources:["https://www.imf.org/en/Data","https://www.worldbank.org/en/research"] },
  { id:"law-civics", name:"Law, Policy & Civic Literacy", terms:["law","hukum","legal","peraturan","regulation","kebijakan","policy","government","pemerintahan","constitution","konstitusi"], scope:"Legal concepts, public institutions, policy analysis, rights, and civic processes.", method:"Jurisdiction and date matter; prioritize official legislation and government sources; distinguish general information from legal advice.", sources:["https://peraturan.go.id/","https://jdih.setneg.go.id/"] },
  { id:"health-literacy", name:"Health & Medical Literacy", terms:["health","kesehatan","medical","medis","medicine","obat","nutrition","nutrisi","mental health","kesehatan mental"], scope:"General health literacy, medical terminology, evidence quality, prevention concepts, and preparation for clinician discussions.", method:"Use reputable clinical/public-health sources; do not diagnose or prescribe; identify emergencies and direct people to qualified care; respect privacy.", sources:["https://www.who.int/","https://medlineplus.gov/"] },
  { id:"education", name:"Education & Learning Science", terms:["education","pendidikan","learning","belajar","teaching","mengajar","curriculum","kurikulum","study","pembelajaran"], scope:"Learning objectives, instructional design, retrieval practice, feedback, assessment, and accessibility.", method:"Start from learner goals and prior knowledge; chunk concepts; use worked examples and practice; measure learning rather than activity.", sources:["https://ies.ed.gov/","https://www.unesco.org/en/education"] },
  { id:"design", name:"Design, UX & Accessibility", terms:["design","desain","ux","ui","interface","antarmuka","accessibility","aksesibilitas","typography","tipografi","visual"], scope:"Visual hierarchy, interaction design, responsive layouts, typography, usability, and accessibility.", method:"Prioritize user tasks; maintain consistency and contrast; test keyboard/mobile behavior; avoid decoration that harms clarity.", sources:["https://www.w3.org/WAI/standards-guidelines/wcag/","https://developer.mozilla.org/en-US/docs/Learn"] },
  { id:"project-management", name:"Project & Systems Management", terms:["project","proyek","planning","perencanaan","workflow","alur kerja","risk","risiko","operations","operasional","systems thinking","berpikir sistem"], scope:"Goal decomposition, dependencies, estimation, risk management, delivery, feedback loops, and systems thinking.", method:"Define outcomes and constraints; map dependencies and owners; track risks and evidence; deliver in small verifiable increments.", sources:["https://www.pmi.org/","https://sre.google/sre-book/table-of-contents/"] },
  { id:"ethics", name:"Ethics & Responsible Technology", terms:["ethics","etika","responsible ai","ai ethics","bias","fairness","keadilan","sustainability","keberlanjutan"], scope:"Fairness, accountability, transparency, human oversight, accessibility, and societal impacts of technology.", method:"Identify affected parties; assess harms and unequal impacts; preserve human control for consequential actions; document trade-offs.", sources:["https://www.unesco.org/en/artificial-intelligence/recommendation-ethics","https://www.nist.gov/itl/ai-risk-management-framework"] }
];

const GENERAL_METHOD = [
  "GENERAL KNOWLEDGE METHOD:",
  "1. Parse the actual question, desired outcome, audience, constraints, and time sensitivity.",
  "2. Retrieve only relevant domain knowledge; prefer current primary/official references for changing facts.",
  "3. Separate verified facts, reasoned inferences, assumptions, estimates, and unknowns.",
  "4. Solve with explicit definitions, units, evidence, and reproducible steps where appropriate.",
  "5. Check counterexamples, edge cases, source dates, safety, and whether the result answers the request.",
  "6. Report limitations honestly. A listed source is a lead, not evidence that the page was fetched."
].join("\n");

export function listKnowledgeDomains() {
  return DOMAINS.map(({ id, name, scope, sources }) => ({ id, name, scope, sources:[...sources] }));
}

export function searchKnowledge(query, limit = 6) {
  const terms = String(query || "").toLowerCase().match(/[a-z0-9À-ÿ+#.-]+/g) || [];
  if (!terms.length) return [];
  const max = Number.isFinite(limit) ? Math.max(1, Math.min(10, Math.floor(limit))) : 6;
  return DOMAINS.map((domain) => {
    const name = domain.name.toLowerCase();
    const haystack = [domain.id, name, domain.scope, ...domain.terms].join(" ").toLowerCase();
    const score = terms.reduce((sum, term) => sum + (domain.terms.some((key) => key === term) ? 4 : name.includes(term) ? 3 : haystack.includes(term) ? 1 : 0), 0);
    return { domain, score };
  }).filter((item) => item.score > 0)
    .sort((a,b) => b.score-a.score || a.domain.name.localeCompare(b.domain.name))
    .slice(0,max)
    .map(({domain,score}) => ({ id:domain.id, name:domain.name, scope:domain.scope, method:domain.method, sources:[...domain.sources], score }));
}

export function buildKnowledgeContext(query, limit = 5) {
  const matches = searchKnowledge(query, limit);
  if (!matches.length) return "";
  const entries = matches.map((item) => [
    `- ${item.name}: ${item.scope}`,
    `  Working method: ${item.method}`,
    `  Starting references: ${item.sources.join(" | ")}.`
  ].join("\n"));
  return [GENERAL_METHOD, "RELEVANT KNOWLEDGE DOMAINS:", ...entries].join("\n");
}

export function getKnowledgeCoreStatus() {
  return {
    name:"NEILTzy Knowledge Core",
    version:"1.0.0",
    mode:"curated_domain_index",
    domainCount:DOMAINS.length,
    domains:DOMAINS.map(({id,name}) => ({id,name})),
    capabilities:{ semanticSearch:false, keywordRetrieval:true, liveSourceFetch:false, modelWeightTransfer:false },
    limitations:["Curated summaries and reference links are not a complete encyclopedia.","Live source retrieval must be provided by an authorized research adapter.","The knowledge index guides the model; it does not add model weights or guarantee factual correctness."]
  };
}
