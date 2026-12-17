import { inspectCode } from "../core/code-lab.js";
import { writeAuditEvent } from "../core/tool-registry.js";

function json(data, status = 200) {
  return Response.json(data, { status });
}

export async function handleCodeLab(request, env, userId) {
  if (request.method !== "POST") {
    return json({ success:false, error:"Method not allowed" }, 405);
  }
  if (!env?.DB) {
    return json({ success:false, error:"Database audit belum tersedia; pemeriksaan ditolak." }, 503);
  }

  try {
    const body = await request.json();
    const result = inspectCode(body.code, body.language || "javascript");
    if (!result.valid) return json({ success:false, ...result }, 400);

    const audit = await writeAuditEvent(env, {
      userId,
      toolName:"code.inspect",
      outcome:"completed",
      detail:JSON.stringify({
        language:result.language,
        codeLength:typeof body.code === "string" ? body.code.length : 0,
        findingIds:result.findings.map((item) => item.id),
        execution:"not_run"
      })
    });

    return json({
      success:true,
      ...result,
      auditRecorded:audit.recorded,
      execution:{ performed:false, reason:"isolated_sandbox_not_connected" }
    });
  } catch (error) {
    console.error("Code Lab API error:", error);
    return json({ success:false, error:"Pemeriksaan kode gagal diproses." }, 500);
  }
}
