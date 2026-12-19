import test from "node:test";
import assert from "node:assert/strict";
import { executeInternalTask, evaluateLogicRule } from "../src/core/internal-execution-engine.js";

test("executes a standalone arithmetic request internally", () => {
  const result = executeInternalTask({ message: "Hitung 125 * 8" });
  assert.equal(result.handled, true);
  assert.equal(result.capability, "deterministic_math");
  assert.equal(result.result.exactValue, 1000);
});

test("does not mistake a mixed natural-language question for a fully internal answer", () => {
  const result = executeInternalTask({ message: "Jelaskan mengapa 2 + 2 = 4" });
  assert.equal(result.handled, false);
});

test("rejects empty internal execution input", () => {
  assert.equal(executeInternalTask({ message: " " }).status, "rejected");
});

test("evaluates a satisfied conjunction rule deterministically", () => {
  const result = evaluateLogicRule({
    conditions: ["payment_received", "stock_available"],
    facts: ["payment_received", "stock_available"],
    conclusion: "process_order"
  });
  assert.equal(result.status, "conditions_met");
  assert.equal(result.conclusion, "process_order");
});

test("does not infer a conclusion when a rule condition is missing", () => {
  const result = evaluateLogicRule({
    conditions: ["payment_received", "stock_available"],
    facts: ["payment_received"],
    conclusion: "process_order"
  });
  assert.equal(result.status, "conditions_not_met");
  assert.deepEqual(result.missing, ["stock_available"]);
  assert.equal(result.conclusion, null);
});

test("never executes arbitrary code; coding work is delegated honestly", () => {
  const result = executeInternalTask({ message: "Debug this JavaScript function: const x = ;" });
  assert.equal(result.handled, false);
  assert.equal(result.status, "delegation_required");
});
