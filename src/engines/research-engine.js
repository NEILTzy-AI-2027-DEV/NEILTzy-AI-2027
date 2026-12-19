export function buildResearchPlan(query) {
  if (typeof query!=="string" || !query.trim()) return { status:"invalid_input", steps:[] };
  return { status:"plan_only", query:query.trim(), steps:["pecah pertanyaan menjadi klaim","cari sumber primer dan tepercaya","catat tanggal dan konteks","bandingkan sumber independen","tandai konflik dan ketidakpastian","susun kesimpulan dengan sitasi"], webSearchIntegrated:false };
}
export function verifyResearchEvidence(items = []) {
  return { status:"manual_or_external_verification_required", checked:0, items:items.map(item=>({ ...item, verified:false })), factualVerificationPerformed:false };
}
