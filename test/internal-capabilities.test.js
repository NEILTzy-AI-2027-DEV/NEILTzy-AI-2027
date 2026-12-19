import test from "node:test";
import assert from "node:assert/strict";
import { evaluateBooleanLogic, inferForwardRules } from "../src/core/logic-engine.js";
import { convertUnit, parseUnitConversion } from "../src/core/unit-conversion-engine.js";
import { analyzeCodeSnippet } from "../src/core/code-analysis-engine.js";
import { executeInternalTask } from "../src/core/internal-execution-engine.js";

test("Boolean logic respects NOT, AND, OR precedence and parentheses", () => {
  assert.equal(evaluateBooleanLogic({ expression: "A AND NOT B OR C", facts: ["A"] }).value, true);
  assert.equal(evaluateBooleanLogic({ expression: "A AND (B OR C)", facts: ["A", "C"] }).value, true);
  assert.equal(evaluateBooleanLogic({ expression: "A AND B", facts: ["A"] }).value, false);
});

test("Boolean logic reports missing facts and rejects malformed expressions", () => {
  const missing = evaluateBooleanLogic({ expression: "A AND B", facts: ["A"] });
  assert.deepEqual(missing.missingFacts, ["B"]);
  assert.equal(evaluateBooleanLogic({ expression: "A AND )", facts: ["A"] }).status, "invalid_expression");
});

test("forward chaining derives facts over multiple passes", () => {
  const result = inferForwardRules({
    facts: ["paid"],
    rules: [{ if: "paid", then: "approved" }, { if: "approved AND stock", then: "ship" }, { if: "approved", then: "stock" }]
  });
  assert.equal(result.facts.includes("ship"), true);
});

test("unit conversion handles metric length and time", () => {
  assert.equal(convertUnit({ value: 2, from: "km", to: "m" }).value, 2000);
  assert.equal(convertUnit({ value: 120, from: "min", to: "h" }).value, 2);
});

test("unit conversion handles temperatures and rejects incompatible units", () => {
  assert.equal(convertUnit({ value: 0, from: "c", to: "f" }).value, 32);
  assert.equal(convertUnit({ value: 1, from: "kg", to: "m" }).status, "incompatible_units");
});

test("chat-style conversion request is recognized internally", () => {
  const result = parseUnitConversion("Konversi 5 km ke m");
  assert.equal(result.handled, true);
  assert.equal(result.result.value, 5000);
});

test("static code analysis finds mismatched delimiters and dangerous sinks", () => {
  const result = analyzeCodeSnippet("function x( { return eval(input); }");
  assert.equal(result.status, "issues_found");
  assert.equal(result.executable, false);
  assert.equal(result.diagnostics.some((item) => item.rule === "dynamic_eval"), true);
});

test("static code analysis ignores delimiters inside strings and comments", () => {
  const result = analyzeCodeSnippet('const s = "}"; // {\nconst x = 1;');
  assert.equal(result.status, "analysis_completed");
});

test("chat task dispatch handles unit conversion and boolean logic internally", () => {
  const unit = executeInternalTask({ message: "Ubah 3 kg menjadi g" });
  assert.equal(unit.capability, "unit_conversion");
  assert.equal(unit.response, "3 kg = 3000 g");
  const logic = executeInternalTask({ message: "logika: A AND NOT B; fakta: A" });
  assert.equal(logic.capability, "boolean_logic");
  assert.equal(logic.result.value, true);
});

test("AI Chat internal dispatcher performs multi-step forward chaining", () => {
  const result = executeInternalTask({
    message: "aturan: paid => approved | approved AND stock => ship; fakta: paid, stock"
  });
  assert.equal(result.capability, "forward_chaining");
  assert.equal(result.result.facts.includes("ship"), true);
});
