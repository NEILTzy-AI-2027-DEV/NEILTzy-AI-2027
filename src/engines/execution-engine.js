const SAFE = new Set(["math","logic","unit_conversion","static_code_analysis"]);
export async function executeCapability({ capability, run } = {}) {
  if (!SAFE.has(capability) || typeof run!=="function") return { status:"blocked", reason:"capability_not_allowlisted" };
  try { return { status:"completed", result:await run(), isolatedSandbox:false }; }
  catch (error) { return { status:"failed", error:error?.message||"execution_failed" }; }
}
