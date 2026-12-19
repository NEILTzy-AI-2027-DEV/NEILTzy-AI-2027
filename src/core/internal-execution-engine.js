import { extractMathCalculations } from "./math-engine.js";
import { analyzeCodingIntent } from "./coding-intelligence.js";

function isStandaloneMathRequest(message, expression) {
  const normalized = message.toLowerCase()
    .replace(/^(?:tolong\\s+)?(?:hitung(?:kan)?|berapa(?:\\s+hasil(?:nya)?\\s+dari)?|hasil(?:nya)?\\s+dari)\\s*/i, "")
    .replace(/[?=.!\\s]/g, "");
  return normalized === expression.replace(/\\s/g, "");
}

/**
 * Evaluates a structured conjunction rule without a language model.
 * Facts are exact string identifiers; every condition must be present.
 */
export function evaluateLogicRule({ conditions = [], facts = [], conclusion = "" } = {}) {
  if (!Array.isArray(conditions) || !Array.isArray(facts) ||
      conditions.length === 0 || conditions.some((item) => typeof item !== "string" || !item.trim()) ||
      facts.some((item) => typeof item !== "string") ||
      typeof conclusion !== "string" || !conclusion.trim()) {
    return { status: "invalid_input", satisfied: false, conclusion: null };
  }
  const factSet = new Set(facts);
  const missing = conditions.filter((condition) => !factSet.has(condition));
  return {
    status: missing.length ? "conditions_not_met" : "conditions_met",
    satisfied: missing.length === 0,
    missing,
    conclusion: missing.length ? null : conclusion
  };
}

/**
 * Runs only deterministic capabilities whose input can be identified safely.
 * Coding diagnostics are advisory; this module never executes untrusted code.
 */
export function executeInternalTask({ message = "" } = {}) {
  if (typeof message !== "string" || !message.trim()) {
    return { handled: false, status: "rejected", reason: "empty_input" };
  }

  const calculations = extractMathCalculations(message);
  if (calculations.length === 1 &&
      isStandaloneMathRequest(message.trim(), calculations[0].expression)) {
    const calculation = calculations[0];
    return {
      handled: true,
      status: "completed",
      capability: "deterministic_math",
      response: `${calculation.expression} = ${calculation.formattedId}`,
      result: calculation
    };
  }

  const coding = analyzeCodingIntent(message);
  if (coding.isCoding) {
    return {
      handled: false,
      status: "delegation_required",
      capability: "coding_diagnostics",
      diagnosticsAvailable: true,
      reason: "Static intent guidance is available; full code analysis/execution is not implemented."
    };
  }

  return { handled: false, status: "unsupported" };
}
