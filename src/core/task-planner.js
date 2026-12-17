import { classifyTask } from "./task-classifier.js";

const PLAYBOOKS = {
  coding: [
    { id:"inspect", title:"Inspect the relevant code and dependencies", tool:"repository.read", risk:"medium" },
    { id:"diagnose", title:"Identify the root cause and affected behavior", tool:null, risk:"low" },
    { id:"patch", title:"Prepare the smallest safe code change", tool:"repository.write", risk:"high", approvalRequired:true },
    { id:"verify", title:"Run relevant tests and security checks", tool:"code.execute", risk:"high", approvalRequired:true },
    { id:"report", title:"Report changed files, test evidence, and remaining risks", tool:null, risk:"low" }
  ],
  research: [
    { id:"scope", title:"Define the question and evidence requirements", tool:null, risk:"low" },
    { id:"retrieve", title:"Retrieve relevant sources and verify publication/context", tool:"research.lookup", risk:"low" },
    { id:"cross-check", title:"Cross-check important claims against independent or primary sources", tool:null, risk:"low" },
    { id:"synthesize", title:"Synthesize findings and distinguish facts from uncertainty", tool:null, risk:"low" }
  ],
  creative: [
    { id:"understand", title:"Extract the requested style, content, and constraints", tool:null, risk:"low" },
    { id:"draft", title:"Prepare a draft that preserves the requested details", tool:null, risk:"low" },
    { id:"review", title:"Check consistency, spelling, and requested format", tool:null, risk:"low" }
  ],
  reasoning: [
    { id:"frame", title:"Frame the problem, goal, and constraints", tool:null, risk:"low" },
    { id:"analyze", title:"Compare plausible explanations or approaches", tool:null, risk:"low" },
    { id:"validate", title:"Check assumptions, edge cases, and calculations", tool:null, risk:"low" },
    { id:"conclude", title:"Present the conclusion with uncertainty clearly labeled", tool:null, risk:"low" }
  ],
  conversation: [
    { id:"understand", title:"Understand the message and relevant context", tool:null, risk:"low" },
    { id:"respond", title:"Respond directly and naturally", tool:null, risk:"low" }
  ],
  general: [
    { id:"understand", title:"Clarify the intended outcome and constraints", tool:null, risk:"low" },
    { id:"solve", title:"Choose and carry out the safest available approach", tool:null, risk:"low" },
    { id:"check", title:"Check the result against the request", tool:null, risk:"low" }
  ]
};

const HIGH_IMPACT = /\b(deploy|production|hapus|delete|bayar|purchase|kirim|send|publish|merge|migrate|credential|secret)\b/i;

export function createTaskPlan(message, options = {}) {
  if (typeof message !== "string" || !message.trim()) {
    return { valid:false, error:"Task message is required.", steps:[] };
  }
  const task = classifyTask(message);
  const category = PLAYBOOKS[task.category] ? task.category : "general";
  const complexity = task.complexity || "normal";
  const selected = PLAYBOOKS[category].map((step, index) => ({
    ...step,
    order:index + 1,
    status:"pending"
  }));
  const sensitive = HIGH_IMPACT.test(message);
  return {
    valid:true,
    planId:typeof options.planId === "string" ? options.planId.slice(0,80) : null,
    category,
    complexity,
    objective:message.trim().slice(0,1200),
    requiresApproval:sensitive || selected.some((step) => step.approvalRequired === true),
    approvalReason:sensitive ? "high-impact action detected" : selected.some((step) => step.approvalRequired) ? "code changes and execution require explicit approval and a safe sandbox" : null,
    executionMode:"plan_only",
    steps:selected,
    safety:{
      mayReadContext:true,
      mayDraftChanges:true,
      mayExecuteCode:false,
      mayWriteRepository:false,
      mayDeploy:false,
      requiresEvidenceForCompletion:true
    }
  };
}

export function buildTaskPlanningContext(message) {
  const plan = createTaskPlan(message);
  if (!plan.valid) return "";
  const steps = plan.steps.map((step) => `${step.order}. ${step.title}${step.approvalRequired ? " (approval and isolated test environment required)" : ""}`).join("\n");
  return [
    "AUTONOMOUS TASK PLANNING:",
    `Task category: ${plan.category}; complexity: ${plan.complexity}.`,
    "Use the following execution checklist internally and complete as many steps as available tools safely allow:",
    steps,
    "Do not claim a step was executed unless a tool or deterministic check actually completed it.",
    "Current mode is plan-only: do not claim repository writes, code execution, external actions, or deployment unless a separately authorized tool performed them.",
    "Ask for approval before high-impact actions. If a required tool is unavailable, state the blocker and provide the next verifiable action."
  ].join("\n");
}
