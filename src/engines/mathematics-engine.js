import { extractMathCalculations } from "../core/math-engine.js";
export function calculateDeterministically(expression) {
  if (typeof expression!=="string" || !expression.trim()) return { status:"invalid_input" };
  const results=extractMathCalculations(expression);
  return results.length ? { status:"calculated", results } : { status:"unsupported_expression", results:[] };
}
