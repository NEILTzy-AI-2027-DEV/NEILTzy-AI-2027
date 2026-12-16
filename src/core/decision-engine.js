
import { classifyTask } from "./task-classifier.js";
import { getAvailableProviders } from "../ai/provider-registry.js";

const INTERNAL_CAPABILITIES = [
  "general",
  "reasoning",
  "planning",
  "analysis"
];

export function makeDecision({
  message,
  env,
  preferredProvider
}) {
  if (typeof message !== "string" || !message.trim()) {
    return {
      success: false,
      authority: "NEILTzy Core",
      reason: "invalid_message"
    };
  }

  const task = classifyTask(message);
  const availableProviders = getAvailableProviders(env);

  const availableIds = availableProviders.map(
    provider => provider.id
  );

  const category = task.category || "general";

  const canHandleInternally =
    INTERNAL_CAPABILITIES.includes(category);

  const selectedProvider =
    preferredProvider && availableIds.includes(preferredProvider)
      ? preferredProvider
      : availableIds[0] || null;

  if (canHandleInternally) {
    return {
      success: true,
      authority: "NEILTzy Core",
      task,
      executionMode: "internal",
      selectedProvider: null,
      availableProviders: availableIds,
      decisionStatus: "approved"
    };
  }

  if (!selectedProvider) {
    return {
      success: false,
      authority: "NEILTzy Core",
      task,
      executionMode: "external",
      reason: "no_provider_available",
      decisionStatus: "rejected"
    };
  }

  return {
    success: true,
    authority: "NEILTzy Core",
    task,
    executionMode: "delegated",
    selectedProvider,
    availableProviders: availableIds,
    decisionStatus: "approved"
  };
}
