import { detectIntent } from "./intent-engine.js";
import { buildRequestContext } from "./context-engine.js";
import { createAutonomousPlan } from "./planner-engine.js";
import { makeDecision } from "./decision-engine.js";
import { buildReasoningFrame } from "./reasoning-engine.js";
export function bootstrapNeiltzyRequest({ message, task, teacherConsultation = false } = {}) {
  const intent = detectIntent(message);
  const category = task?.category || task || intent.type;
  const context = buildRequestContext({ message, task:{ category } });
  const plan = createAutonomousPlan({ task:{ category }, teacherConsultation });
  const reasoning = buildReasoningFrame({ question:message });
  const decision = makeDecision({ intent, explicitTeacherConsultation:teacherConsultation });
  return { identity:"NEILTzy Core", intent, context, plan, reasoning, decision, bootstrapped:true };
}
