const REQUEST_TIMEOUT_MS = 55_000;

function extractText(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => typeof part?.text === "string" ? part.text : "")
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

export async function generateGemma({
  message,
  env,
  systemPrompt = ""
}) {
  const endpoint = env?.GEMMA_ENDPOINT;
  const apiKey = env?.GEMMA_API_KEY;
  const model = env?.GEMMA_MODEL;

  if (!endpoint || !apiKey || !model) {
    throw new Error(
      "Server Gemma belum dikonfigurasi. Admin perlu mengisi GEMMA_ENDPOINT, GEMMA_API_KEY, dan GEMMA_MODEL."
    );
  }

  let parsedEndpoint;
  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    throw new Error("GEMMA_ENDPOINT bukan URL yang valid.");
  }

  if (parsedEndpoint.protocol !== "https:") {
    throw new Error("GEMMA_ENDPOINT wajib menggunakan HTTPS.");
  }

  try {
    const response = await fetch(parsedEndpoint.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: systemPrompt || "You are NEILTzy AI, a careful coding and problem-solving assistant. Reply in clear Indonesian unless asked otherwise."
          },
          { role: "user", content: message }
        ],
        max_tokens: 4096,
        temperature: 0.3
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    const raw = await response.text();
    let payload;
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch {
      throw new Error(`Server Gemma mengirim respons non-JSON (HTTP ${response.status}).`);
    }

    if (!response.ok) {
      const detail = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
      throw new Error(`Server Gemma gagal: ${String(detail).slice(0, 500)}`);
    }

    const text = extractText(payload).trim();
    if (!text) {
      throw new Error("Server Gemma mengembalikan respons kosong.");
    }

    return text;
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("Server Gemma melewati batas waktu 55 detik.");
    }
    throw error;
  }
}
