export function proposeAdaptation({ evaluation, benchmarkId, currentVersion } = {}) {
  if (!evaluation || evaluation.status==="failed") return { status:"blocked", reason:"evaluation_failed" };
  return { status:"proposal_only", benchmarkId:benchmarkId||null, currentVersion:currentVersion||"unknown", changes:[], requiresHumanApproval:true, modelWeightsChanged:false };
}
