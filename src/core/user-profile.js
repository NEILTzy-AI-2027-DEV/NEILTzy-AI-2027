
export async function getUserProfile(env, userId) {
  if (!env.DB) {
    throw new Error("Database D1 belum terhubung.");
  }

  if (
    typeof userId !== "string" ||
    !userId.trim()
  ) {
    throw new Error("User ID tidak valid.");
  }

  const user = await env.DB.prepare(`
    SELECT
      id,
      email,
      created_at
    FROM users
    WHERE id = ?
    LIMIT 1
  `).bind(userId).first();

  if (!user) {
    return {
      success: false,
      error: "Pengguna tidak ditemukan."
    };
  }

  return {
    success: true,
    profile: {
      id: user.id,
      email: user.email,
      createdAt: user.created_at
    }
  };
}
