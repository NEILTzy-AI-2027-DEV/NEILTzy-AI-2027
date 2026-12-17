const TOOL_POLICIES = Object.freeze({
  "knowledge.search": { permission:"read:knowledge", risk:"low" },
  "research.lookup": { permission:"read:research", risk:"low" },
  "code.inspect": { permission:"code:inspect", risk:"low" },
  "code.execute": { permission:"code:execute:sandbox", risk:"high" },
  "repository.read": { permission:"repo:read", risk:"medium" },
  "repository.write": { permission:"repo:write:approved", risk:"high" },
  "production.deploy": { permission:"deploy:approved", risk:"critical" }
});

export function listRegisteredTools() {
  return Object.entries(TOOL_POLICIES).map(([name, policy]) => ({ name, ...policy }));
}

export function authorizeToolCall(toolName, grantedPermissions = [], approval = false) {
  const policy = TOOL_POLICIES[toolName];
  if (!policy) return { allowed:false, reason:"unknown_tool" };
  if (!grantedPermissions.includes(policy.permission)) return { allowed:false, reason:"permission_missing", required:policy.permission };
  if (["high","critical"].includes(policy.risk) && approval !== true) return { allowed:false, reason:"explicit_approval_required", risk:policy.risk };
  return { allowed:true, risk:policy.risk };
}

export async function writeAuditEvent(env, { userId = null, toolName, outcome, detail = "" }) {
  if (!env?.DB) return { recorded:false, reason:"database_unavailable" };
  if (!toolName || !outcome) throw new Error("toolName dan outcome wajib diisi.");
  await env.DB.prepare(
    "INSERT INTO tool_audit_logs (id, user_id, tool_name, outcome, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), userId, String(toolName).slice(0,120), String(outcome).slice(0,40), String(detail).slice(0,1000), new Date().toISOString()).run();
  return { recorded:true };
}
