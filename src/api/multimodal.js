const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_AUDIO_BYTES = 6 * 1024 * 1024;
const MAX_JSON_BYTES = 9 * 1024 * 1024;
const IMAGE_MODEL = "@cf/moondream/moondream3.1-9B-A2B";
const AUDIO_MODEL = "@cf/openai/whisper-large-v3-turbo";

const json = (data, status = 200) => Response.json(data, { status });

function decodedBase64Bytes(value) {
  if (typeof value !== "string" || !value || !/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) return -1;
  return Math.floor(value.length * 3 / 4) - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0);
}

function extractResultText(result) {
  return result?.answer || result?.text || result?.transcription_info?.text || result?.response || "";
}

async function readLimitedJson(request) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) return { error: "Ukuran unggahan maksimal 9 MB.", status: 413 };
  if (!request.body) return { error: "Isi permintaan kosong.", status: 400 };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_JSON_BYTES) {
        await reader.cancel();
        return { error: "Ukuran unggahan maksimal 9 MB.", status: 413 };
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
    const parsed = JSON.parse(new TextDecoder().decode(merged));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { error: "Isi permintaan tidak valid.", status: 400 };
    return { body: parsed };
  } catch {
    return { error: "Format JSON tidak valid.", status: 400 };
  }
}

async function logModelEvent(env, userId, kind, outcome, detail = {}) {
  try {
    await env.DB?.prepare("INSERT INTO operational_events (id, severity, event_type, user_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), outcome === "success" ? "info" : "error", `multimodal.${kind}.${outcome}`,
        userId, JSON.stringify(detail).slice(0, 1800), new Date().toISOString()).run();
  } catch (error) {
    console.error("Multimodal event logging failed:", error);
  }
}

export async function handleMultimodal(request, env, kind, userId = null) {
  if (request.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
  if (!userId) return json({ success: false, error: "Login diperlukan untuk memakai model gambar dan audio.", code: "AUTH_REQUIRED" }, 401);
  if (!env?.AI || typeof env.AI.run !== "function") {
    await logModelEvent(env, userId, kind, "failure", { code: "AI_NOT_CONFIGURED" });
    return json({ success: false, error: "Workers AI belum terhubung.", code: "AI_NOT_CONFIGURED" }, 503);
  }

  const parsed = await readLimitedJson(request);
  if (parsed.error) return json({ success: false, error: parsed.error }, parsed.status);
  const body = parsed.body;

  try {
    if (kind === "image") {
      const match = typeof body.image === "string"
        ? body.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/)
        : null;
      if (!match) return json({ success: false, error: "Gambar harus JPEG, PNG, atau WebP dalam format data URL." }, 400);
      const bytes = decodedBase64Bytes(match[2]);
      if (bytes <= 0 || bytes > MAX_IMAGE_BYTES) return json({ success: false, error: "Ukuran gambar maksimal 4 MB." }, 413);
      const question = typeof body.question === "string" ? body.question.trim().slice(0, 4000) : "";
      const started = Date.now();
      const result = await env.AI.run(IMAGE_MODEL, {
        task: "query",
        image: body.image,
        question: question || "Jelaskan isi gambar ini secara rinci dalam bahasa Indonesia.",
        reasoning: false,
        max_tokens: 1200
      });
      const answer = extractResultText(result);
      if (typeof answer !== "string" || !answer.trim()) {
        await logModelEvent(env, userId, "image", "failure", { reason: "empty_model_response", durationMs: Date.now() - started });
        return json({ success: false, error: "Model gambar tidak mengembalikan jawaban." }, 502);
      }
      await logModelEvent(env, userId, "image", "success", { model: IMAGE_MODEL, durationMs: Date.now() - started, inputBytes: bytes });
      return json({ success: true, modality: "image", model: IMAGE_MODEL, response: answer.trim() });
    }

    if (kind === "audio") {
      const audio = body.audio;
      const bytes = decodedBase64Bytes(audio);
      const mimeType = typeof body.mimeType === "string" ? body.mimeType.toLowerCase().split(";")[0].trim() : "";
      const allowedTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/m4a", "audio/webm", "audio/ogg", "audio/flac"];
      if (!allowedTypes.includes(mimeType) || bytes <= 0) return json({ success: false, error: "Format audio tidak didukung. Gunakan MP3, WAV, M4A, WebM, OGG, atau FLAC." }, 400);
      if (bytes > MAX_AUDIO_BYTES) return json({ success: false, error: "Ukuran audio maksimal 6 MB." }, 413);
      const started = Date.now();
      const result = await env.AI.run(AUDIO_MODEL, {
        audio,
        task: "transcribe",
        language: "id",
        condition_on_previous_text: false
      });
      const transcript = extractResultText(result);
      if (typeof transcript !== "string" || !transcript.trim()) {
        await logModelEvent(env, userId, "audio", "failure", { reason: "empty_model_response", durationMs: Date.now() - started });
        return json({ success: false, error: "Tidak ada ucapan yang berhasil dikenali." }, 422);
      }
      await logModelEvent(env, userId, "audio", "success", { model: AUDIO_MODEL, durationMs: Date.now() - started, inputBytes: bytes });
      return json({ success: true, modality: "audio", model: AUDIO_MODEL, transcript: transcript.trim() });
    }

    return json({ success: false, error: "Jenis multimodal tidak dikenal." }, 404);
  } catch (error) {
    console.error("Multimodal inference failed:", error instanceof Error ? error.message : error);
    await logModelEvent(env, userId, kind, "failure", { message: String(error?.message || error).slice(0, 400) });
    return json({ success: false, error: "Pemrosesan multimodal gagal. Periksa ketersediaan model dan kuota Workers AI.", code: "MULTIMODAL_INFERENCE_FAILED" }, 502);
  }
}
