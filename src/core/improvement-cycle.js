const REQUIRED = ["observedWeakness","expectedBenefit","smallestSafeChange","acceptanceTests","rollbackPlan"];
export function createImprovementProposal(input = {}) {
  const proposal = {
    observedWeakness: String(input.observedWeakness || "").trim(),
    expectedBenefit: String(input.expectedBenefit || "").trim(),
    smallestSafeChange: String(input.smallestSafeChange || "").trim(),
    acceptanceTests: Array.isArray(input.acceptanceTests) ? input.acceptanceTests.map(String).map((x)=>x.trim()).filter(Boolean).slice(0,20) : [],
    rollbackPlan: String(input.rollbackPlan || "").trim(),
    status:"proposal",
    requiresOwnerApproval:true,
    createdAt:new Date().toISOString()
  };
  const missing = REQUIRED.filter((key) => Array.isArray(proposal[key]) ? proposal[key].length === 0 : !proposal[key]);
  return { valid:missing.length === 0, missing, proposal };
}
