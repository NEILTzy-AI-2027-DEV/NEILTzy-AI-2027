export async function recordOperationalEvent(env, { severity = "info", eventType, userId = null, detail = {} }) {
  if (!env?.DB || !eventType) return { recorded: false, reason: "database_unavailable" };
  const safeDetail = typeof detail === "string" ? detail : JSON.stringify(detail);
  await env.DB.prepare(`INSERT INTO operational_events
    (id, severity, event_type, user_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), String(severity).slice(0, 16), String(eventType).slice(0, 120),
      userId, String(safeDetail || "").slice(0, 2000), new Date().toISOString()).run();
  return { recorded: true };
}

export async function getOperationalSummary(env, userId) {
  const rows = await env.DB.prepare(`SELECT severity, event_type, COUNT(*) AS total, MAX(created_at) AS last_seen
    FROM operational_events WHERE user_id = ? OR user_id IS NULL
    GROUP BY severity, event_type ORDER BY last_seen DESC LIMIT 50`).bind(userId).all();
  return rows.results || [];
}
