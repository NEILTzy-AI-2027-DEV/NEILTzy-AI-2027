const SELF_BUILD_PATTERNS = [
  "bangun otak", "membangun otak", "kembangkan dirimu", "mengembangkan diri",
  "self improve", "self-improvement", "self improvement", "improve yourself",
  "perbaiki kemampuanmu", "tingkatkan kemampuanmu sendiri", "buat dirimu lebih pintar",
  "bangun kecerdasan", "mengembangkan kecerdasan", "kembangkan kecerdasan", "kembangkan sistem ai"
];

const CAPABILITIES = [
  { id: "reasoning", name: "Reasoning & planning", status: "partial", next: "Add task decomposition, evidence checks, and deterministic validators." },
  { id: "conversation-memory", name: "Conversation context", status: "partial", next: "Improve durable memory relevance ranking, recency, and user controls." },
  { id: "self-evaluation", name: "Response self-evaluation", status: "partial", next: "Run structural response checks and track explicit user feedback." },
  { id: "tool-use", name: "Tool execution", status: "planned", next: "Add a permissioned tool registry with schemas, timeouts, and audit logs." },
  { id: "research", name: "Research & retrieval", status: "partial", next: "Configure the optional Brave Search API secret, then add page retrieval and independent corroboration." },
  { id: "programming-knowledge", name: "Programming knowledge catalog", status: "implemented", next: "Expand curated topics and connect a verified documentation retrieval provider." },
  { id: "knowledge-core", name: "Cross-domain Knowledge Core", status: "partial", next: "Expand reviewed domain material and connect verified, version-aware retrieval sources." },
  { id: "knowledge-library", name: "Curated cross-domain knowledge library", status: "partial", next: "Expand reviewed notes, improve relevance ranking, and connect live source-backed retrieval." },
  { id: "code-lab", name: "Code inspection & test planning", status: "partial", next: "Connect a separately isolated execution sandbox; current API only performs static inspection." },
  { id: "research-catalog", name: "Official research source catalog", status: "implemented", next: "Expand the allowlist and add a search-provider adapter for broader discovery." },
  { id: "live-research", name: "Live official-source retrieval", status: "implemented", next: "Add independent source corroboration and verify search-provider availability in production." },
  { id: "public-web-search", name: "Public web search adapter", status: "partial", next: "Add BRAVE_SEARCH_API_KEY as a Cloudflare Worker secret to activate indexed public-web discovery." },
  { id: "tool-permissions", name: "Permissioned tool registry & audit", status: "partial", next: "Connect approved tool adapters and persist every invocation in D1." },
  { id: "self-improvement-lifecycle", name: "D1 proposal lifecycle, version history, evaluation & owner approval", status: "implemented", next: "Connect verified patch execution and evidence-backed release gates; code changes remain manually controlled." },
  { id: "self-modification", name: "Controlled self modification", status: "partial", next: "Proposal governance is implemented; automated patch generation, isolated tests, and evidence-backed merge/deploy are not connected." },
  { id: "sandbox-adapter", name: "Safe isolated sandbox adapter", status: "partial", next: "Adapter and fail-closed route are ready; connect a real isolated provider with network disabled and resource limits." },
  { id: "operations-monitoring", name: "D1 operational events and failure monitoring", status: "implemented", next: "Add alert delivery and scheduled retention/health checks." },
  { id: "multimodal", name: "Image understanding & audio transcription", status: "partial", next: "Authenticated image query and Indonesian audio transcription routes are wired to Workers AI with streamed size limits and D1 outcome logs; production inference still needs a real upload smoke test." }
];

export function isSelfImprovementRequest(message) {
  if (typeof message !== "string") return false;
  const normalized = message.toLowerCase();
  return SELF_BUILD_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function getSelfImprovementStatus() {
  return {
    core: "NEILTzy Self-Improvement Core",
    version: "0.7.0",
    mode: "supervised",
    capabilities: CAPABILITIES.map((item) => ({ ...item })),
    autonomy: {
      mayInspect: true,
      mayPlan: true,
      mayDraftChanges: true,
      mayRunSandboxTests: false,
      mayMergeWithoutApproval: false,
      mayDeployWithoutApproval: false,
      mayAccessSecrets: false
    }
  };
}

export function buildSelfImprovementContext(message) {
  if (!isSelfImprovementRequest(message)) return "";
  const status = getSelfImprovementStatus();
  const gaps = status.capabilities
    .filter((item) => item.status !== "implemented")
    .map((item) => `- ${item.name} [${item.status}]: ${item.next}`)
    .join("\n");

  return [
    "SELF-IMPROVEMENT MODE — SUPERVISED ENGINEERING:",
    "The user is asking NEILTzy to develop its own AI capabilities.",
    "Act as a system architect: inspect the current architecture, identify the highest-impact capability gap, propose a minimal implementation, define measurable acceptance tests, and state dependencies.",
    "Separate what is already implemented from partial and planned capabilities. Never claim a planned feature already works.",
    "You may design code changes and test plans. Actual repository writes, secret access, merges, production changes, and deployments require explicit owner authorization and suitable connected tools.",
    "Never attempt unrestricted self-modification, privilege escalation, secret extraction, or disabling security controls.",
    "Current capability gaps:",
    gaps,
    "Before responding, perform a brief private quality check: did the answer address the request, preserve constraints, distinguish facts from assumptions, and include a verifiable next step? Do not reveal private chain-of-thought; report only concise findings and corrections.",
    "For every proposed self-improvement, define: observed weakness, expected user benefit, smallest safe change, acceptance tests, rollback plan, and dependencies. Prefer measurable tests over self-declared intelligence scores.",
    "Recommended development cycle: observe failure or goal → diagnose gap → propose small versioned change → implement in isolated branch → run tests and security checks → request owner approval → merge/deploy only after approval → monitor and roll back if needed."
  ].join("\n");
}

/**
 * Structural checks only; passing these checks does not prove factual correctness.
 */
export function evaluateResponse(response) {
  const text = typeof response === "string" ? response.trim() : "";
  const checks = {
    nonEmpty: text.length > 0,
    noUnresolvedPlaceholder: !/\[(?:insert\b[^\]]*|placeholder\b[^\]]*|your .* here|todo\b[^\]]*)\]/i.test(text),
    hasSubstance: text.length >= 24
  };
  const warnings = [];
  if (!checks.nonEmpty) warnings.push("empty_response");
  if (!checks.noUnresolvedPlaceholder) warnings.push("unresolved_placeholder");
  if (!checks.hasSubstance) warnings.push("response_may_be_too_brief");
  return {
    passed: Object.values(checks).every(Boolean),
    scope: "structural_only",
    checks,
    warnings
  };
}
