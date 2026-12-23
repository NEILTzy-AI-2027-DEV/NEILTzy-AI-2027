import { searchResearch, getResearchProviderStatus } from "../core/research.js";

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function handleResearch(request, env) {
  if (request.method === "GET") {
    return json({ success: true, research: getResearchProviderStatus(env) });
  }
  if (request.method !== "POST") return json({ success: false, error: "Method not allowed." }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ success: false, error: "JSON tidak valid." }, 400); }
  const result = await searchResearch(body?.query, env);
  return json(result, result.status || 200);
}
