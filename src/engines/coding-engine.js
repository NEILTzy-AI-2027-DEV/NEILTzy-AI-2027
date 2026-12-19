import { analyzeCodeSnippet } from "../core/code-analysis-engine.js";
export function inspectCode(source) {
  if (typeof source!=="string" || !source.trim()) return { status:"invalid_input", executed:false };
  return { ...analyzeCodeSnippet(source), executed:false, executionAvailable:false };
}
