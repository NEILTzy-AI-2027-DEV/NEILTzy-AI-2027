/**
 * Safe sandbox boundary.
 * This adapter intentionally does not evaluate code in the Worker isolate.
 * A real provider must implement the documented execute() contract and be
 * deployed as a separate, network-isolated execution service.
 */
const MAX_CODE_CHARS = 50_000;
const ALLOWED_LANGUAGES = new Set(["javascript", "typescript", "python"]);

export function getSandboxStatus(env) {
  return {
    available: Boolean(env?.CODE_SANDBOX && typeof env.CODE_SANDBOX.execute === "function"),
    executionEnabled: false,
    reason: "No trusted isolated sandbox binding is configured.",
    requiredContract: "CODE_SANDBOX.execute({ jobId, code, language, limits, network: false })"
  };
}

export async function executeInSandbox(env, { code, language = "javascript", jobId = crypto.randomUUID() }) {
  if (typeof code !== "string" || !code.trim()) {
    return { success: false, status: 400, error: "Kode wajib berupa teks." };
  }
  if (code.length > MAX_CODE_CHARS) {
    return { success: false, status: 413, error: "Kode melebihi batas 50.000 karakter." };
  }
  if (!ALLOWED_LANGUAGES.has(language)) {
    return { success: false, status: 400, error: "Bahasa belum diizinkan." };
  }
  const sandbox = env?.CODE_SANDBOX;
  if (!sandbox || typeof sandbox.execute !== "function") {
    return { success: false, status: 503, error: "Sandbox terisolasi belum terpasang; kode tidak dijalankan.", code: "SANDBOX_NOT_CONFIGURED" };
  }
  // Contract requires provider-side isolation, no credentials, no outbound network,
  // CPU/memory/time limits, and ephemeral per-job filesystem.
  try {
    const result = await sandbox.execute({
      jobId, code, language,
      network: false,
      limits: { timeoutMs: 10_000, memoryMb: 128, cpuMs: 5_000, outputBytes: 32_000 }
    });
    return { success: true, status: 200, result };
  } catch (error) {
    return { success: false, status: 502, error: "Eksekusi sandbox gagal.", detail: String(error?.message || error).slice(0, 300) };
  }
}
