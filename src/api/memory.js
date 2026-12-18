
import {
  saveMemory,
  getMemories,
  deleteMemory
} from "../core/memory.js";

function json(data, status = 200) {
  return Response.json(data, { status });
}

export async function handleMemory(request, env, userId) {
  if (!env.DB) {
    return json({ success: false, error: "Database belum tersedia." }, 503);
  }

  if (!["GET", "POST", "DELETE"].includes(request.method)) {
    return json({ success: false, error: "Method not allowed" }, 405);
  }

  try {
    if (!userId) return json({ success: false, error: "Unauthorized" }, 401);

    if (request.method === "GET") {
      const memories = await getMemories(env, userId);

      return json({
        success: true,
        memories
      });
    }

    if (request.method === "POST") {
      const body = await request.json();

      if (
        typeof body.content !== "string" ||
        !body.content.trim() ||
        body.content.length > 5000
      ) {
        return json({
          success: false,
          error: "Isi memori tidak valid."
        }, 400);
      }

      const result = await saveMemory(
        env,
        userId,
        body.content.trim()
      );

      return json(result, 201);
    }

    const body = await request.json();

    if (typeof body.memoryId !== "string") {
      return json({
        success: false,
        error: "ID memori tidak valid."
      }, 400);
    }

    const result = await deleteMemory(
      env,
      userId,
      body.memoryId
    );

    return json(result);
  } catch (error) {
    console.error("Memory API error:", error);

    return json({
      success: false,
      error: "Pengelolaan memori gagal."
    }, 500);
  }
}
