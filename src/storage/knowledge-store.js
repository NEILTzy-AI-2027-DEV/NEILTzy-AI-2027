export async function saveKnowledgeCandidate(db, record) {
  if (!db || typeof db.prepare!=="function") return { status:"storage_unavailable" };
  if (!record || record.status!=="candidate" || record.verified!==true) return { status:"rejected", reason:"verified_candidate_required" };
  await db.prepare("INSERT INTO knowledge_records (id, content, source, created_at) VALUES (?, ?, ?, ?)").bind(crypto.randomUUID(), record.content, record.source||"unspecified", new Date().toISOString()).run();
  return { status:"stored" };
}
