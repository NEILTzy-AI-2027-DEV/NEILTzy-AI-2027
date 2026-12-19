export async function saveMemory(db, entry) {
  if (!db || typeof db.prepare!=="function") return { status:"storage_unavailable" };
  if (!entry || entry.status!=="candidate" || !entry.userId) return { status:"rejected", reason:"consented_memory_entry_required" };
  return { status:"not_configured", reason:"No approved memory schema wired; no data persisted" };
}
