export function getModelRuntimeStatus(env = {}) {
  const configured=Boolean(env.NEILTZY_MODEL_ENDPOINT && env.NEILTZY_MODEL_API_KEY);
  return { mode:configured?"external_neiltzy_inference_endpoint":"no_independent_model_configured", configured, weightsHostedInWorker:false, trainingAvailable:false };
}
