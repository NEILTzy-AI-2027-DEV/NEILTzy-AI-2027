const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_AUDIO_BYTES = 6 * 1024 * 1024;
const MAX_JSON_BYTES = 9 * 1024 * 1024;
const IMAGE_MODEL = "@cf/moondream/moondream3.1-9B-A2B";
const AUDIO_MODEL = "@cf/openai/whisper-large-v3-turbo";

function json(data, status = 200) {
  return Response.json(data, { status });
}

function bodyTooLarge(request) {
  const length = Number(request.headers.get("Content-Length") || 0);
  return Number.isFinite(length) && length > MAX_JSON_BYTES;
}

function decodedBase64Bytes(value) {
  if (typeof value !== "string" || !value || !/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) {
    return -1;
  }
  return Math.floor(value.length * 3 / 4) - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0);
}

function extractResultText(result) {
  return result?.answer || result?.text || result?.transcription_info?.text || result?.response || "";
}

async function readJson(request) {
  if (bodyTooLarge(request)) return { error: "Ukuran unggahan terlalu besar." };
  try {
    return await request.json();
  } catch {
    return { error: "Format JSON tidak valid." };
  }
}

export async function handleMultimodal(request, env, kind, userId = null) {
  if (request.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
  if (!userId) return json({ success: false, error: "Login diperlukan untuk memakai model gambar dan audio.", code: "AUTH_REQUIRED" }, 401);\n  if (!env?.AI || typeof env.AI.run !== "function") {
    return json({ success: false, error: "Workers AI belum terhubung.", code: "AI_NOT_CONFIGURED" }, 503);
  }

  const body = await readJson(request);
  if (body?.error) return json({ success: false, error: body.error }, 413);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ success: false, error: "Isi permintaan tidak valid." }, 400);
  }

  try {
    if (kind === "image") {
      const dataUri = body.image;
      const match = typeof dataUri === "string"
        ? dataUri.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/)
        : null;
      if (!match) {
        return json({ success: false, error: "Gambar harus berupa JPEG, PNG, atau WebP dalam format data URL." }, 400);
      }
      const bytes = decodedBase64Bytes(match[2]);
      if (bytes <= 0 || bytes > MAX_IMAGE_BYTES) {
        return json({ success: false, error: "Ukuran gambar maksimal 4 MB." }, 413);
      }
      const question = typeof body.question === "string" ? body.question.trim().slice(0, 4000) : "";
      const result = await env.AI.run(IMAGE_MODEL, {
        task: "query",
        image: dataUri,
        question: question || "Jelaskan isi gambar ini secara rinci dalam bahasa Indonesia.",
        reasoning: false,
        max_tokens: 1200
      });
      const answer = extractResultText(result);
      if (typeof answer !== "string" || !answer.trim()) {
        return json({ success: false, error: "Model gambar tidak mengembalikan jawaban." }, 502);
      }
      return json({ success: true, modality: "image", model: IMAGE_MODEL, response: answer.trim() });
    }

    if (kind === "audio") {
      const audio = body.audio;
      const bytes = decodedBase64Bytes(audio);
      const mimeType = typeof body.mimeType === "string" ? body.mimeType.toLowerCase().split(";")[0].trim() : "";
      const allowedTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/m4a", "audio/webm", "audio/ogg", "audio/flac"];
      if (!allowedTypes.includes(mimeType) || bytes <= 0) {
        return json({ success: false, error: "Format audio tidak didukung. Gunakan MP3, WAV, M4A, WebM, OGG, atau FLAC." }, 400);
      }
      if (bytes > MAX_AUDIO_BYTES) {
        return json({ success: false, error: "Ukuran audio maksimal 6 MB." }, 413);
      }
      const result = await env.AI.run(AUDIO_MODEL, {
        audio,
        task: "transcribe",
        language: "id",
        condition_on_previous_text: false
      });
      const transcript = extractResultText(result);
      if (typeof transcript !== "string" || !transcript.trim()) {
        return json({ success: false, error: "Tidak ada ucapan yang berhasil dikenali." }, 422);
      }
      return json({ success: true, modality: "audio", model: AUDIO_MODEL, transcript: transcript.trim() });
    }

    return json({ success: false, error: "Jenis multimodal tidak dikenal." }, 404);
  } catch (error) {
    console.error("Multimodal inference failed:", error instanceof Error ? error.message : error);\n    try { await env.DB?.prepare("INSERT INTO operational_events (id, severity, event_type, user_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), "error", "multimodal.inference.failure", userId, JSON.stringify({ kind, message: String(error?.message || error).slice(0, 400) }), new Date().toISOString()).run(); } catch (logError) { console.error("Multimodal failure log failed:", logError); }
    return json({
      success: false,
      error: "Pemrosesan multimodal gagal. Periksa ketersediaan model dan kuota Workers AI.",
      code: "MULTIMODAL_INFERENCE_FAILED"
    }, 502);
  }
}
