export function normalizeKnowledgeRecord(record = {}) {
  if (typeof record.content !== "string" || !record.content.trim()) return { status:"rejected", reason:"empty_content" };
  return { status:"candidate", content:record.content.trim().slice(0,20000), source:typeof record.source==="string"?record.source:"unspecified", provenance:record.provenance || null, verified:record.verified===true, createdAt:new Date().toISOString() };
}
export function rankKnowledge(records = [], query = "") {
  const terms = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  return records.map((r,i)=>({record:r,score:terms.reduce((n,t)=>n+(String(r.content||"").toLowerCase().includes(t)?1:0),0),index:i})).sort((a,b)=>b.score-a.score).map(x=>x.record);
}
