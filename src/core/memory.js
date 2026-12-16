
export async function saveMemory(env, userId, content) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  if (!userId || !content) {
    throw new Error("User ID dan isi memori wajib diisi.");
  }

  const id = crypto.randomUUID();

  await env.DB.prepare(`
    INSERT INTO memories (id, user_id, content, created_at)
    VALUES (?, ?, ?, ?)
  `).bind(
    id,
    userId,
    content,
    new Date().toISOString()
  ).run();

  return {
    success: true,
    memoryId: id
  };
}

export async function getMemories(env, userId) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  const result = await env.DB.prepare(`
    SELECT id, content, created_at
    FROM memories
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 50
  `).bind(userId).all();

  return result.results || [];
}

export async function deleteMemory(env, userId, memoryId) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  const result = await env.DB.prepare(`
    DELETE FROM memories
    WHERE id = ? AND user_id = ?
  `).bind(memoryId, userId).run();

  return {
    success: true,
    deleted: result.meta.changes > 0
  };
}
