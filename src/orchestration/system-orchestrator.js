import { enrichWithUniversalCore } from "../core/orchestrator-bridge.js";
import { routeTask } from "./task-router.js";
import { createAutonomousPlan } from "../core/planner-engine.js";
import { buildRequestContext } from "../core/context-engine.js";
import { composeResult } from "./result-composer.js";

export function prepareSystemRequest({ message, mode = "chat", teacherConsultation = false } = {}) {
  const task = routeTask(message);
  if (task.category === "invalid") throw new Error("Permintaan kosong atau tidak valid.");
  const context = buildRequestContext({ message, task: { category: task.category }, mode });
  const plan = createAutonomousPlan({ task: { category: task.category }, teacherConsultation });
  return { identity: "NEILTzy Core", task, context, plan };
}

export { composeResult };

export async function prepareSystemRequestWithCore(input = {}) {
  const base = typeof prepareSystemRequest === "function" ? prepareSystemRequest(input) : input;
  return enrichWithUniversalCore(base, input);
}
