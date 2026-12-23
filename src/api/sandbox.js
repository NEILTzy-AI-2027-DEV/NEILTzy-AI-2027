import { executeInSandbox, getSandboxStatus } from "../core/sandbox-adapter.js";

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function handleSandbox(request, env) {
  if (request.method === "GET") return json({ success: true, sandbox: getSandboxStatus(env) });
  if (request.method !== "POST") return json({ success: false, error: "Method not allowed." }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ success: false, error: "JSON tidak valid." }, 400); }
  const result = await executeInSandbox(env, body || {});
  return json(result, result.status || 200);
}
