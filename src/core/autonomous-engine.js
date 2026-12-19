const TASK_ORDER = ["coding", "research", "creative", "reasoning", "conversation", "general"];

function normalizeMode(mode) {
  return ["chat", "prompt", "debug"].includes(mode) ? mode : "chat";
}

export function createAutonomousPlan({ message, task, mathContext = "", codingAnalysis = {}, internalExecution = null, mode = "chat" } = {}) {
  const cleanMessage = typeof message === "string" ? message.trim() : "";
  if (!cleanMessage) {
    return { version: "1.1.0", status: "rejected", task: "unknown", mode: normalizeMode(mode), steps: [], requiresProvider: false, reason: "empty_input" };
  }

  const category = TASK_ORDER.includes(task?.category) ? task.category : "general";
  const steps = [{ id: "understand", owner: "neiltzy_core", purpose: "Tentukan tujuan, batasan, dan bentuk keluaran." }];
  if (internalExecution?.handled) {
    steps.push({ id: "execute_internal", owner: internalExecution.capability, purpose: "Jalankan kemampuan deterministik internal tanpa provider." });
  } else if (mathContext) {
    steps.push({ id: "calculate", owner: "internal_math_engine", purpose: "Gunakan hasil hitung deterministik yang tersedia sebagai konteks." });
  }
  if (codingAnalysis?.isCoding) {
    steps.push({ id: "diagnose", owner: "neiltzy_core", purpose: "Periksa gejala dan batas diagnostik; jangan mengklaim menjalankan kode." });
  }
  if (category === "research") {
    steps.push({ id: "research", owner: "provider_assisted", purpose: "Riset langsung belum tersedia pada tahap ini; delegasikan hanya bila provider memiliki akses yang sesuai." });
  }
  if (!internalExecution?.handled) {
    steps.push({ id: "synthesize", owner: "provider_assisted", purpose: "Minta draf jawaban untuk pekerjaan yang belum didukung kemampuan internal." });
  }
  steps.push({ id: "quality_check", owner: "neiltzy_core", purpose: "Periksa kelengkapan, konsistensi, dan klaim yang belum diverifikasi." });

  return {
    version: "1.1.0",
    status: "planned",
    task: category,
    mode: normalizeMode(mode),
    steps,
    requiresProvider: !internalExecution?.handled,
    internalCapabilitiesUsed: [
      ...(internalExecution?.handled ? [internalExecution.capability] : []),
      ...(mathContext && !internalExecution?.handled ? ["deterministic_math_context"] : []),
      ...(codingAnalysis?.isCoding ? ["coding_intent_diagnostics"] : []),
      "task_planning",
      "response_quality_check"
    ],
    limitations: [
      ...(category === "research" ? ["Live web retrieval is not executed by this system yet."] : []),
      ...(codingAnalysis?.isCoding ? ["Arbitrary code execution and full static analysis are not implemented."] : []),
      "Basic response checks do not establish factual correctness or train model weights."
    ]
  };
}

export function buildAutonomousContext(plan) {
  if (!plan || plan.status !== "planned") return "";
  const steps = plan.steps.map((step, index) => `${index + 1}. [${step.owner}] ${step.purpose}`);
  return [
    "NEILTzy AUTONOMOUS EXECUTION PLAN (internal orchestration):",
    `Task: ${plan.task}; mode: ${plan.mode}.`,
    ...steps,
    "Quality rules: do not claim a tool was run unless it actually ran; distinguish computed results, provider-generated analysis, and unverified assumptions.",
    "NEILTzy Core owns task framing, sequencing, synthesis, and final quality checks."
  ].join("\n");
}

export function evaluateAutonomousResponse(response) {
  const text = typeof response === "string" ? response.trim() : "";
  const checks = { nonEmpty: text.length > 0, withinOutputLimit: text.length <= 50000 };
  return {
    status: Object.values(checks).every(Boolean) ? "passed_basic_checks" : "needs_review",
    checks,
    characterCount: text.length,
    scope: "Basic structural checks only; factual correctness is not established."
  };
}
