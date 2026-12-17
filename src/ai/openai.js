const DEFAULT_MODEL = "gpt-6.3-astra";
const MAX_OUTPUT_TOKENS = 8192;
const REQUEST_TIMEOUT_MS = 45000;

function extractOutputText(data) {
  if (typeof data?.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  return (data?.output || [])
    .flatMap((item) => Array.isArray(item.content) ? item.content : [])
    .filter((item) => item.type === "output_text" && typeof item.text === "string")
    .map((item) => item.text)
    .join("")
    .trim();
}

export async function generateOpenAI({
  message,
  env,
  systemPrompt = ""
}) {
  const apiKey = env?.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OpenAI API key belum dikonfigurasi.");
  }

  const model = typeof env.OPENAI_MODEL === "string" && env.OPENAI_MODEL.trim()
    ? env.OPENAI_MODEL.trim()
    : DEFAULT_MODEL;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort("OpenAI request timeout"), REQUEST_TIMEOUT_MS);

  let response;
  let data;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        reasoning: { effort: "medium" },
        instructions: systemPrompt,
        input: message,
        max_output_tokens: MAX_OUTPUT_TOKENS
      }),
      signal: controller.signal
    });

    data = await response.json().catch(() => ({}));
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("OpenAI tidak merespons dalam batas waktu 45 detik.");
    }
    throw new Error("Tidak dapat terhubung ke layanan OpenAI.");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const apiMessage = typeof data?.error?.message === "string"
      ? data.error.message
      : `HTTP ${response.status}`;
    console.error("OpenAI API request failed:", {
      status: response.status,
      requestId: response.headers.get("x-request-id"),
      message: apiMessage
    });
    throw new Error(`OpenAI API menolak permintaan (HTTP ${response.status}): ${apiMessage}`);
  }

  const result = extractOutputText(data);
  if (!result) {
    throw new Error("OpenAI berhasil dihubungi tetapi tidak mengembalikan teks jawaban.");
  }

  return result;
}
