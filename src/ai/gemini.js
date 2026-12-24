
const GEMINI_MODEL = "gemini-3.5-flash-lite";

export async function generateGemini({
  message,
  env,
  systemPrompt = ""
}) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Gemini API key belum dikonfigurasi.");
  }

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      contents: [
        {
          role: "user",
          parts: [{ text: message }]
        }
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Gemini API error:", data);
    throw new Error("Gemini gagal memproses permintaan.");
  }

  const result = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("");

  if (!result) {
    throw new Error("Gemini tidak memberikan jawaban.");
  }

  return result;
}
