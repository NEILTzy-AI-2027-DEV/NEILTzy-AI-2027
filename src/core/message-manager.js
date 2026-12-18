
const MAX_USER_MESSAGE_LENGTH = 12000;
const MAX_ASSISTANT_MESSAGE_LENGTH = 50000;

const ALLOWED_ROLES = [
  "user",
  "assistant"
];

export async function saveMessage(
  env,
  userId,
  conversationId,
  role,
  content
) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  if (!userId || !conversationId) {
    throw new Error("Identitas percakapan tidak valid.");
  }

  if (!ALLOWED_ROLES.includes(role)) {
    throw new Error("Role pesan tidak valid.");
  }

  const maxLength = role === "assistant"
    ? MAX_ASSISTANT_MESSAGE_LENGTH
    : MAX_USER_MESSAGE_LENGTH;

  if (
    typeof content !== "string" ||
    !content.trim() ||
    content.length > maxLength
  ) {
    throw new Error("Isi pesan tidak valid.");
  }

  const conversation = await env.DB.prepare(`
    SELECT id
    FROM conversations
    WHERE id = ? AND user_id = ?
  `).bind(
    conversationId,
    userId
  ).first();

  if (!conversation) {
    throw new Error("Percakapan tidak ditemukan.");
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await env.DB.prepare(`
    INSERT INTO messages (
      id,
      conversation_id,
      role,
      content,
      created_at
    )
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    id,
    conversationId,
    role,
    content.trim(),
    now
  ).run();

  await env.DB.prepare(`
    UPDATE conversations
    SET updated_at = ?
    WHERE id = ? AND user_id = ?
  `).bind(
    now,
    conversationId,
    userId
  ).run();

  return {
    success: true,
    messageId: id,
    createdAt: now
  };
}

export async function getMessages(
  env,
  userId,
  conversationId,
  limit = 50
) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  const conversation = await env.DB.prepare(`
    SELECT id
    FROM conversations
    WHERE id = ? AND user_id = ?
  `).bind(
    conversationId,
    userId
  ).first();

  if (!conversation) {
    throw new Error("Percakapan tidak ditemukan.");
  }

  const safeLimit = Math.min(
    Math.max(Number(limit) || 50, 1),
    100
  );

  const result = await env.DB.prepare(`
    SELECT id, role, content, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY created_at DESC, rowid DESC
    LIMIT ?
  `).bind(
    conversationId,
    safeLimit
  ).all();

  return (result.results || []).reverse();
}
