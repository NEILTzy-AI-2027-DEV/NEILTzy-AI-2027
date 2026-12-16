
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export async function generateCloudflare({
  message,
  env,
  systemPrompt = ""
}) {
  if (!env.AI) {
    throw new Error("Cloudflare Workers AI belum terhubung.");
  }

  const result = await env.AI.run(MODEL, {
    messages: [
      {
        role: "system",
        content: systemPrompt || "You are NEILTzy AI."
      },
      {
        role: "user",
        content: message
      }
    ],
    max_tokens: 4096
  });

  const response =
    result?.response ||
    result?.choices?.[0]?.message?.content;

  if (!response) {
    throw new Error("Cloudflare AI tidak memberikan jawaban.");
  }

  return response;
}
