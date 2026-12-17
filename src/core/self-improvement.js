const SELF_BUILD_PATTERNS = [
  "bangun otak", "membangun otak", "kembangkan dirimu", "mengembangkan diri",
  "self improve", "self-improvement", "self improvement", "improve yourself",
  "perbaiki kemampuanmu", "tingkatkan kemampuanmu sendiri", "buat dirimu lebih pintar",
  "bangun kecerdasan", "mengembangkan kecerdasan", "kembangkan sistem ai"
];

const CAPABILITIES = [
  { id: "reasoning", name: "Reasoning & planning", status: "partial", next: "Add task decomposition, evidence checks, and deterministic validators." },
  { id: "conversation-memory", name: "Conversation context", status: "partial", next: "Persist and retrieve user-approved memories with retention controls." },
  { id: "tool-use", name: "Tool execution", status: "planned", next: "Add a permissioned tool registry with schemas, timeouts, and audit logs." },
  { id: "research", name: "Research & retrieval", status: "planned", next: "Connect a source-backed search and retrieval adapter." },
  { id: "code-lab", name: "Code generation & testing", status: "partial", next: "Add isolated code validation and regression tests before proposing changes." },
  { id: "self-evaluation", name: "Self evaluation", status: "planned", next: "Measure task outcomes, detect recurring failures, and create improvement proposals." },
  { id: "self-modification", name: "Controlled self modification", status: "planned", next: "Generate versioned patches, run tests in isolation, and require owner approval before merge or deploy." },
  { id: "multimodal", name: "Multimodal input/output", status: "planned", next: "Add explicit image, audio, and document adapters when providers support them." }
];

export function isSelfImprovementRequest(message) {
  if (typeof message !== "string") return false;
  const normalized = message.toLowerCase();
  return SELF_BUILD_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function getSelfImprovementStatus() {
  return {
    core: "NEILTzy Self-Improvement Core",
    version: "0.1.0",
    mode: "supervised",
    capabilities: CAPABILITIES.map((item) => ({ ...item })),
    autonomy: {
      mayInspect: true,
      mayPlan: true,
      mayDraftChanges: true,
      mayRunSandboxTests: true,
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
    "Recommended development cycle: observe failure or goal → diagnose gap → propose small versioned change → implement in isolated branch → run tests and security checks → request owner approval → merge/deploy only after approval → monitor and roll back if needed."
  ].join("\n");
}
