
import { classifyTask } from "./task-classifier.js";
import { getAvailableProviders } from "../ai/provider-registry.js";

export function makeDecision({
  message,
  env,
  preferredProvider
}) {
  const task = classifyTask(message);
  const availableProviders = getAvailableProviders(env);

  const availableIds = availableProviders.map(
    provider => provider.id
  );

  const selectedProvider =
    preferredProvider &&
    availableIds.includes(preferredProvider)
      ? preferredProvider
      : availableIds[0] || null;

  if (!selectedProvider) {
    return {
      success: false,
      authority: "NEILTzy Core",
      reason: "no_provider_available",
      task
    };
  }

  return {
    success: true,
    authority: "NEILTzy Core",
    task,
    selectedProvider,
    availableProviders: availableIds,
    decisionStatus: "approved"
  };
}
