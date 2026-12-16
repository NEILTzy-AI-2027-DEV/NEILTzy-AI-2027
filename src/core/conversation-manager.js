
function createId() {
  return crypto.randomUUID();
}

export async function createConversation(env, userId, title = "Percakapan Baru") {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  if (!userId) {
    throw new Error("User ID wajib diisi.");
  }

  const id = createId();
  const now = new Date().toISOString();

  await env.DB.prepare(`
    INSERT INTO conversations (
      id,
      user_id,
      title,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    id,
    userId,
    String(title).slice(0, 120),
    now,
    now
  ).run();

  return {
    id,
    title,
    createdAt: now
  };
}

export async function getConversations(env, userId) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  const result = await env.DB.prepare(`
    SELECT id, title, created_at, updated_at
    FROM conversations
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT 100
  `).bind(userId).all();

  return result.results || [];
}

export async function deleteConversation(env, userId, conversationId) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  const result = await env.DB.prepare(`
    DELETE FROM conversations
    WHERE id = ? AND user_id = ?
  `).bind(
    conversationId,
    userId
  ).run();

  return {
    success: true,
    deleted: result.meta.changes > 0
  };
}
