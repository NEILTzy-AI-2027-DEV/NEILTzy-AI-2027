const MODELS = [
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
];

export async function generateCloudflare({
  message,
  env,
  systemPrompt = ""
}) {
  if (!env?.AI || typeof env.AI.run !== "function") {
    throw new Error("Cloudflare Workers AI belum terhubung.");
  }

  const failures = [];
  for (const model of MODELS) {
    try {
      const result = await env.AI.run(model, {
        messages: [
          {
            role: "system",
            content: systemPrompt || "You are NEILTzy AI, a careful coding and problem-solving assistant. Reply in clear Indonesian unless asked otherwise. For coding tasks, explain assumptions, provide complete usable code, and check likely errors."
          },
          { role: "user", content: message }
        ],
        max_tokens: 8192,
        temperature: 0.3
      });

      const response =
        result?.response ||
        result?.choices?.[0]?.message?.content;

      if (typeof response === "string" && response.trim()) {
        return response.trim();
      }
      failures.push(`${model}: respons kosong`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "kesalahan tidak diketahui";
      failures.push(`${model}: ${reason}`);
      console.error("Workers AI model failed:", model, reason);
    }
  }

  throw new Error(
    `Semua model Workers AI gagal. Periksa kuota harian dan ketersediaan model. ${failures.join(" | ")}`
  );
}
