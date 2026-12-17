import { getOperationalSummary, recordOperationalEvent } from "../core/operations.js";
import { getSandboxStatus } from "../core/sandbox-adapter.js";

export async function handleOperations(request, env, userId) {
  if (request.method !== "GET") return Response.json({ success: false, error: "Method not allowed" }, { status: 405 });
  try {
    const events = await getOperationalSummary(env, userId);
    return Response.json({ success: true, sandbox: getSandboxStatus(env), events });
  } catch (error) {
    await recordOperationalEvent(env, { severity: "error", eventType: "operations.summary.failure", userId, detail: { message: String(error?.message || error).slice(0, 400) } }).catch(() => {});
    return Response.json({ success: false, error: "Ringkasan operasi tidak tersedia." }, { status: 503 });
  }
}
