import { extractMathCalculations } from "./math-engine.js";
import { analyzeCodingIntent } from "./coding-intelligence.js";
import { parseUnitConversion } from "./unit-conversion-engine.js";
import { evaluateBooleanLogic } from "./logic-engine.js";

function stripMathInstruction(message) {
  return message.toLowerCase().replace(/^(?:tolong\s+)?(?:hitung(?:kan)?|berapa(?:\s+hasil(?:nya)?\s+dari)?|hasil(?:nya)?\s+dari)\s*/i, "").trim();
}

function isStandaloneMathRequest(message, expression) {
  const normalized = stripMathInstruction(message).replace(/[?=.! \t\r\n]/g, "");
  return normalized === expression.replace(/\s/g, "");
}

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

/** Execute safe, deterministic tasks. Arbitrary user code is never evaluated here. */
export function executeInternalTask({ message = "" } = {}) {
  if (typeof message !== "string" || !message.trim()) {
    return { handled: false, status: "rejected", reason: "empty_input" };
  }
  const clean = message.trim();

  const conversion = parseUnitConversion(clean);
  if (conversion) return conversion;

  const logicMatch = clean.match(/^logika:\s*(.+?)\s*;\s*fakta:\s*(.*)$/i);
  if (logicMatch) {
    const facts = logicMatch[2].split(",").map((fact) => fact.trim()).filter(Boolean);
    const result = evaluateBooleanLogic({ expression: logicMatch[1], facts });
    if (result.status === "invalid_expression" || result.status === "invalid_input") {
      return { handled: false, status: result.status, capability: "boolean_logic" };
    }
    return {
      handled: true,
      status: "completed",
      capability: "boolean_logic",
      result,
      response: "Hasil logika: " + (result.value ? "BENAR" : "SALAH") +
        (result.missingFacts.length ? ". Fakta belum tersedia: " + result.missingFacts.join(", ") : ".")
    };
  }

  const mathInput = stripMathInstruction(clean);
  const calculations = extractMathCalculations(mathInput);
  if (calculations.length === 1 &&
      isStandaloneMathRequest(clean, calculations[0].expression)) {
    const calculation = calculations[0];
    return {
      handled: true,
      status: "completed",
      capability: "deterministic_math",
      response: calculation.expression + " = " + calculation.formattedId,
      result: calculation
    };
  }

  const coding = analyzeCodingIntent(clean);
  if (coding.isCoding) {
    return {
      handled: false,
      status: "delegation_required",
      capability: "coding_diagnostics",
      diagnosticsAvailable: true,
      reason: "Coding analysis is advisory; arbitrary code execution is not enabled."
    };
  }
  return { handled: false, status: "unsupported" };
}
