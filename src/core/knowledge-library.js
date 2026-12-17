/**
 * NEILTzy Knowledge Library
 * Compact, reviewed foundational notes used as model context.
 * These notes are educational starting points, not a substitute for current source retrieval.
 */

const NOTES = [
  {id:"math-modeling",domain:"mathematics",title:"Mathematical modeling",keywords:["model","modeling","matematika","equation","persamaan","quantitative"],content:"Translate the real question into variables, parameters, constraints, and an objective. State assumptions and units. Solve symbolically or numerically, then interpret the result in the original context. Check dimensions, boundary values, and sensitivity to assumptions."},
  {id:"statistics",domain:"mathematics",title:"Statistical reasoning",keywords:["statistics","statistik","sample","sampel","mean","median","variance","confidence","significance"],content:"Identify the target population, sampling frame, sample size, measurement process, and missing data. Describe distributions before selecting tests. Report effect sizes and uncertainty, not only p-values. Statistical association alone does not establish causation."},
  {id:"probability",domain:"mathematics",title:"Probability and uncertainty",keywords:["probability","probabilitas","bayes","risk","risiko","chance","likelihood"],content:"Define the event and reference class. Distinguish independent from conditional events. Use base rates and conditional probability consistently. For decisions, combine likelihood with impact and explain uncertainty rather than presenting estimates as certainty."},

  {id:"scientific-method",domain:"science",title:"Scientific method and evidence",keywords:["science","sains","experiment","eksperimen","hypothesis","hipotesis","evidence","bukti"],content:"Form a falsifiable question and hypothesis; define measurable outcomes; identify controls and confounders; use repeatable methods; report limitations. Prefer converging evidence from independent studies over a single striking result."},
  {id:"physics",domain:"science",title:"Physics problem solving",keywords:["physics","fisika","force","gaya","energy","energi","motion","gerak"],content:"Draw a system boundary and diagram. List knowns, unknowns, units, and assumptions. Select conservation laws or governing equations that match the regime. Check dimensions, sign conventions, limiting cases, and whether the result is physically plausible."},
  {id:"biology",domain:"science",title:"Biological systems",keywords:["biology","biologi","cell","sel","organism","organisme","ecology","ekologi"],content:"Distinguish levels of organization and timescales. Account for interactions, feedback, environmental context, and variation between organisms. Avoid extrapolating from cell or animal studies directly to human outcomes without supporting evidence."},

  {id:"algorithms",domain:"computer-science",title:"Algorithm design",keywords:["algorithm","algoritma","complexity","kompleksitas","big o","search","sort"],content:"Specify input constraints, output contract, and invariants. Choose a strategy suited to data size and structure. Analyze time and space complexity, including worst-case behavior. Test empty, minimal, maximal, duplicate, malformed, and adversarial inputs."},
  {id:"data-structures",domain:"computer-science",title:"Data structures",keywords:["data structure","struktur data","array","map","tree","graph","queue","stack"],content:"Choose structures based on required operations, ordering, mutation, memory, and concurrency. Compare lookup, insertion, deletion, and traversal costs. Preserve invariants and define ownership or mutability rules clearly."},
  {id:"machine-learning",domain:"computer-science",title:"Machine learning lifecycle",keywords:["machine learning","ml","ai","artificial intelligence","kecerdasan buatan","training","model"],content:"Define the task and baseline before choosing a model. Split data to prevent leakage; match metrics to real costs; evaluate subgroup performance and calibration. Monitor drift after deployment. A model score is not proof of general intelligence or reliability."},

  {id:"requirements",domain:"software-engineering",title:"Requirements and architecture",keywords:["software","architecture","arsitektur","requirements","kebutuhan","api","system design"],content:"Translate user outcomes into observable requirements and acceptance criteria. Separate domain logic from transport and persistence. Define module boundaries, contracts, failure behavior, and data ownership. Prefer the smallest reversible design that supports the next real use case."},
  {id:"testing",domain:"software-engineering",title:"Testing strategy",keywords:["test","testing","testing","unit test","integration","regression","pengujian"],content:"Use unit tests for deterministic logic, integration tests for component contracts, and end-to-end tests for critical user journeys. Include negative and boundary cases. A passing test suite proves only the behaviors it actually exercises."},
  {id:"reliability",domain:"software-engineering",title:"Reliability and operations",keywords:["reliability","reliabilitas","deploy","deployment","observability","monitoring","rollback"],content:"Set service objectives and monitor latency, errors, traffic, and saturation. Make deployments repeatable and reversible. Use bounded retries, timeouts, idempotency, and structured logs. Verify the deployed revision rather than assuming a successful commit means production is updated."},

  {id:"threat-model",domain:"cybersecurity",title:"Threat modeling",keywords:["security","keamanan","cybersecurity","threat","ancaman","attack","serangan"],content:"Identify assets, trust boundaries, entry points, actors, and likely abuse cases. Estimate likelihood and impact. Apply defense in depth and least privilege. Revisit the model when data flows, integrations, or permissions change."},
  {id:"identity-access",domain:"cybersecurity",title:"Identity and access control",keywords:["authentication","autentikasi","authorization","otorisasi","permission","izin","token","secret"],content:"Authentication establishes who is acting; authorization determines what that identity may do. Enforce server-side checks on every sensitive operation. Scope credentials narrowly, store secrets outside source control, rotate them when exposed, and audit consequential actions."},
  {id:"privacy",domain:"cybersecurity",title:"Privacy by design",keywords:["privacy","privasi","personal data","data pribadi","retention","consent"],content:"Collect only data needed for a stated purpose. Minimize retention and access. Explain processing clearly, protect data in transit and at rest, and provide appropriate deletion and export controls. Do not put secrets or sensitive personal data into diagnostic logs."},

  {id:"data-quality",domain:"data",title:"Data quality and provenance",keywords:["data","dataset","quality","kualitas","provenance","missing","missingness"],content:"Record origin, collection time, schema, units, transformations, and license. Check duplicates, missingness, outliers, inconsistent categories, and sampling bias. Preserve raw inputs and make transformations reproducible."},
  {id:"sql-modeling",domain:"data",title:"Relational data modeling",keywords:["sql","database","basis data","schema","normalization","index","query"],content:"Model entities and relationships explicitly. Define primary and foreign keys, constraints, and transaction boundaries. Normalize to reduce update anomalies, then add indexes based on measured query patterns. Parameterize values and validate access permissions."},
  {id:"visualization",domain:"data",title:"Data visualization",keywords:["visualization","visualisasi","chart","grafik","dashboard"],content:"Choose a chart that matches the comparison or relationship. Label units, population, timeframe, and source. Use honest scales and visible uncertainty. Avoid decorative effects that obscure magnitude or create false comparisons."},

  {id:"source-evaluation",domain:"research",title:"Evaluating sources",keywords:["research","riset","source","sumber","fact check","verifikasi","citation","sitasi"],content:"Check author expertise, institution, publication date, method, evidence, conflicts, and corrections. Prefer primary documents for what they directly establish and systematic reviews for broad evidence synthesis. Corroborate consequential claims independently."},
  {id:"research-synthesis",domain:"research",title:"Evidence synthesis",keywords:["literature review","tinjauan pustaka","synthesis","sintesis","study","studi"],content:"Define inclusion criteria and search scope before reviewing. Extract methods, sample, outcomes, limitations, and conflicts consistently. Explain disagreements and heterogeneity. Do not treat absence of evidence as evidence of absence."},

  {id:"clear-writing",domain:"language",title:"Clear communication",keywords:["writing","menulis","communication","komunikasi","explain","jelaskan","clarity"],content:"Lead with the user's actual answer or requested action. Organize supporting detail by importance. Define technical terms, use concrete examples, and remove ambiguity. Match tone and detail to the audience without changing factual meaning."},
  {id:"translation",domain:"language",title:"Faithful translation",keywords:["translation","terjemahan","translate","terjemahkan","localization","lokalisasi"],content:"Preserve intent, register, names, numbers, units, and domain terminology. Translate idioms by meaning rather than word-for-word form. Flag ambiguity when context is insufficient; do not silently invent missing information."},

  {id:"historical-method",domain:"history",title:"Historical reasoning",keywords:["history","sejarah","historical","sejarahwan","primary source","arsip"],content:"Place evidence in chronology and social context. Distinguish contemporary primary sources, later scholarship, and popular retellings. Compare perspectives and provenance. Mark contested interpretations instead of flattening them into a single certainty."},
  {id:"economics-decisions",domain:"economics",title:"Economic decision analysis",keywords:["economics","ekonomi","business","bisnis","cost","biaya","market","pasar"],content:"State the decision, alternatives, constraints, and time horizon. Separate fixed, variable, and opportunity costs. Test assumptions and sensitivity to demand, price, and uncertainty. Distinguish descriptive analysis from recommendations and forecasts."},
  {id:"legal-jurisdiction",domain:"law-civics",title:"Legal information literacy",keywords:["law","hukum","legal","regulation","peraturan","jurisdiction","yurisdiksi"],content:"Always identify jurisdiction, effective date, and applicable authority. Prefer official legislation, regulations, and court materials. Distinguish binding law from commentary. General explanations are not a substitute for advice from a qualified local professional."},
  {id:"health-evidence",domain:"health-literacy",title:"Health evidence literacy",keywords:["health","kesehatan","medical","medis","medicine","obat","symptom","gejala"],content:"Use current guidance from recognized public-health agencies and clinical sources. Distinguish screening, diagnosis, treatment, and prevention. Explain uncertainty and red flags. Do not diagnose or prescribe; encourage appropriate professional care, especially for urgent symptoms."},
  {id:"learning-design",domain:"education",title:"Effective learning design",keywords:["education","pendidikan","learning","belajar","teaching","mengajar","study"],content:"Define a measurable learning objective. Break material into manageable concepts, model worked examples, and use retrieval practice with spaced review. Give timely feedback and gradually remove scaffolding. Assess transfer, not memorization alone."},
  {id:"ux-design",domain:"design",title:"User-centered interface design",keywords:["design","desain","ux","ui","interface","antarmuka","accessibility","aksesibilitas"],content:"Start from user tasks and context. Establish hierarchy, consistent components, readable typography, contrast, and clear feedback. Support keyboard and assistive technology. Test on real viewport sizes and prioritize clarity over visual effects."},
  {id:"project-delivery",domain:"project-management",title:"Project planning and delivery",keywords:["project","proyek","planning","perencanaan","milestone","dependency","risiko","risk"],content:"Define outcome, scope, owner, constraints, and acceptance criteria. Decompose work into deliverables and dependencies. Track assumptions, risks, and decision points. Deliver in small increments and review evidence at each milestone."},
  {id:"responsible-ai",domain:"ethics",title:"Responsible AI practice",keywords:["ethics","etika","responsible ai","bias","fairness","human oversight","pengawasan"],content:"Identify affected people and potential harms. Evaluate quality across relevant groups and contexts. Explain limitations, preserve human review for consequential decisions, provide recourse, and monitor after release. Avoid claims that exceed measured capability."}
];

const STOP_WORDS = new Set(["the","and","for","with","from","this","that","yang","dan","atau","untuk","dengan","dari","pada","dalam","apa","bagaimana","bisa","kah","adalah","ini","itu"]);

export function searchKnowledgeLibrary(query, limit = 5) {
  const tokens = String(query || "").toLowerCase().match(/[a-z0-9À-ÿ+#.-]+/g) || [];
  const meaningful = tokens.filter((token) => token.length > 2 && !STOP_WORDS.has(token));
  if (!meaningful.length) return [];
  const max = Number.isFinite(limit) ? Math.max(1, Math.min(8, Math.floor(limit))) : 5;
  return NOTES.map((note) => {
    const haystack = [note.id,note.domain,note.title,...note.keywords,note.content].join(" ").toLowerCase();
    const score = meaningful.reduce((total,token) => total + (note.keywords.some((key) => key === token) ? 4 : note.title.toLowerCase().includes(token) ? 3 : haystack.includes(token) ? 1 : 0),0);
    return {note,score};
  }).filter(({score}) => score > 0)
    .sort((a,b) => b.score-a.score || a.note.title.localeCompare(b.note.title))
    .slice(0,max)
    .map(({note,score}) => ({id:note.id,domain:note.domain,title:note.title,content:note.content,score}));
}

export function buildKnowledgeLibraryContext(query, limit = 4) {
  const matches = searchKnowledgeLibrary(query,limit);
  if (!matches.length) return "";
  return [
    "RETRIEVED FOUNDATIONAL KNOWLEDGE NOTES:",
    "Use these notes as concise conceptual guidance. They are curated summaries, not live-verified source quotations. Apply only relevant notes and explain uncertainty.",
    ...matches.map((item) => `- [${item.domain}] ${item.title}: ${item.content}`)
  ].join("\n");
}

export function getKnowledgeLibraryStatus() {
  return {noteCount:NOTES.length,domainCount:new Set(NOTES.map((note)=>note.domain)).size,mode:"curated_keyword_retrieval"};
}
