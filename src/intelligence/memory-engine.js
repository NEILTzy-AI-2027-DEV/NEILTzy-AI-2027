export function createMemoryEntry({ userId, content, consent = false, sensitivity = "normal" } = {}) {
  if (!consent) return { status:"not_saved", reason:"consent_required" };
  if (!userId || typeof content!=="string" || !content.trim()) return { status:"rejected", reason:"invalid_input" };
  if (sensitivity === "sensitive") return { status:"rejected", reason:"sensitive_memory_not_allowed" };
  return { status:"candidate", userId:String(userId), content:content.trim().slice(0,4000), createdAt:new Date().toISOString(), retention:"user_controlled" };
}
export function selectRelevantMemories(entries = [], query = "", limit = 5) {
  const q=String(query).toLowerCase(); return entries.filter(e=>e && typeof e.content==="string" && e.content.toLowerCase().includes(q)).slice(0,Math.max(0,Math.min(10,limit)));
}
