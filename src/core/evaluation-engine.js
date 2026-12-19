export function evaluateTeacherResponse({ provider, response }) {
  const text = typeof response === "string" ? response.trim() : "";
  const checks = {
    nonEmpty: text.length > 0,
    hasSubstance: text.length >= 40,
    providerIdentified: typeof provider === "string" && provider.length > 0
  };
  return {
    provider,
    checks,
    structuralScore: Object.values(checks).filter(Boolean).length / Object.keys(checks).length,
    verdict: Object.values(checks).every(Boolean) ? "candidate_for_review" : "insufficient",
    limitation: "Penilaian struktur bukan verifikasi kebenaran fakta atau kualitas penalaran."
  };
}

export function evaluateTeacherSet(results = []) {
  return {
    evaluated: results.length,
    providers: results.map((item) => evaluateTeacherResponse(item)),
    factualVerification: "not_performed",
    trainingApproval: false
  };
}
