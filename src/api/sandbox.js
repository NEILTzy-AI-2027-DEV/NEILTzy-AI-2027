import { executeInSandbox, getSandboxStatus } from "../core/sandbox-adapter.js";
import { recordOperationalEvent } from "../core/operations.js";

const json = (data, status = 200) => Response.json(data, { status });

export async function handleSandbox(request, env, userId) {
  if (request.method === "GET") return json({ success: true, sandbox: getSandboxStatus(env) });
  if (request.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
  try {
    const body = await request.json();
    const result = await executeInSandbox(env, body || {});
    await recordOperationalEvent(env, {
      severity: result.success ? "info" : "warning",
      eventType: result.success ? "sandbox.job.completed" : "sandbox.job.blocked_or_failed",
      userId,
      detail: { language: body?.language || "javascript", codeLength: typeof body?.code === "string" ? body.code.length : 0, code: result.code || null, reason: result.error || null }
    });
    return json(result, result.status || 200);
  } catch (error) {
    await recordOperationalEvent(env, { severity: "error", eventType: "sandbox.request.failure", userId, detail: { message: String(error?.message || error).slice(0, 400) } }).catch(() => {});
    return json({ success: false, error: "Permintaan sandbox gagal." }, 400);
  }
}
