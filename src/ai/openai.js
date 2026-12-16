
export async function generateOpenAI({
  message,
  env,
  systemPrompt = ""
}) {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key belum dikonfigurasi.");
  }

  const response = await fetch(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        instructions: systemPrompt,
        input: message,
        max_output_tokens: 4096
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("OpenAI API error:", data);
    throw new Error("OpenAI gagal memproses permintaan.");
  }

  const result = data.output
    ?.flatMap(item => item.content || [])
    .filter(item => item.type === "output_text")
    .map(item => item.text)
    .join("");

  if (!result) {
    throw new Error("OpenAI tidak memberikan jawaban.");
  }

  return result;
}
