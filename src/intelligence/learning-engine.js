export function createLearningRecord({ provider, prompt, response, consent = false, privacyReviewed = false, licenseReviewed = false } = {}) {
  if (!consent) return { status:"rejected", reason:"explicit_consent_required", trainingEligible:false };
  if (!privacyReviewed || !licenseReviewed) return { status:"quarantined", reason:"privacy_and_license_review_required", trainingEligible:false };
  if (![provider,prompt,response].every(x=>typeof x==="string"&&x.trim())) return { status:"rejected", reason:"invalid_provenance", trainingEligible:false };
  return { status:"candidate", provider, prompt:prompt.slice(0,8000), response:response.slice(0,20000), provenance:{provider, capturedAt:new Date().toISOString()}, trainingEligible:false, reviewRequired:true };
}
