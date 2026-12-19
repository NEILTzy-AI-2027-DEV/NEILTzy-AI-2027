export function buildReasoningFrame({ question, facts = [], constraints = [] } = {}) {
  if (typeof question !== "string" || !question.trim()) return { status:"invalid_input" };
  return { status:"prepared", question:question.trim(), knownFacts:Array.isArray(facts)?facts.filter(x=>typeof x==="string").slice(0,50):[], constraints:Array.isArray(constraints)?constraints.filter(x=>typeof x==="string").slice(0,30):[], checks:["bedakan fakta dan asumsi","uji konsistensi","cari bukti yang menyangkal","nyatakan ketidakpastian"] };
}
export function checkClaimSupport(claim, evidence = []) {
  if (typeof claim !== "string" || !claim.trim()) return { supported:false, status:"invalid_claim" };
  const usable = evidence.filter(x => x && typeof x.text==="string" && typeof x.source==="string");
  return { supported:false, status:usable.length?"evidence_requires_review":"no_evidence", evidenceCount:usable.length, note:"Kerangka ini belum melakukan verifikasi fakta otomatis." };
}
