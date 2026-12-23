const MAX_CODE_LENGTH = 50_000;
const LANGUAGES = new Set(["javascript", "typescript", "python"]);

export function getSandboxStatus(env = {}) {
  const providerPresent = Boolean(env.CODE_SANDBOX && typeof env.CODE_SANDBOX.execute === "function");
  const trusted = env.CODE_SANDBOX_TRUSTED === "true";
  return {
    available: providerPresent && trusted,
    executionEnabled: providerPresent && trusted,
    reason: providerPresent && trusted ? "trusted_provider_configured" : "trusted_isolated_provider_not_configured",
    workerIsolateExecution: false
  };
}

export async function executeInSandbox(env = {}, input = {}) {
  const { code, language = "javascript" } = input;
  if (typeof code !== "string" || !code.trim()) {
    return { success: false, status: 400, code: "INVALID_CODE", error: "Kode wajib berupa teks." };
  }
  if (code.length > MAX_CODE_LENGTH) {
    return { success: false, status: 413, code: "CODE_TOO_LARGE", error: "Kode melebihi batas 50.000 karakter." };
  }
  if (!LANGUAGES.has(language)) {
    return { success: false, status: 400, code: "LANGUAGE_NOT_ALLOWED", error: "Bahasa pemrograman tidak diizinkan." };
  }

  const status = getSandboxStatus(env);
  if (!status.executionEnabled) {
    return { success: false, status: 503, code: "SANDBOX_NOT_CONFIGURED", error: "Sandbox terisolasi tepercaya belum dikonfigurasi; kode tidak dijalankan." };
  }

  try {
    const result = await env.CODE_SANDBOX.execute({
      jobId: crypto.randomUUID(),
      code,
      language,
      network: false,
      credentials: false,
      ephemeralFilesystem: true,
      limits: { timeoutMs: 10_000, cpuMs: 5_000, memoryMb: 128, outputBytes: 32_000 }
    });
    return { success: true, status: 200, result };
  } catch {
    return { success: false, status: 502, code: "SANDBOX_PROVIDER_ERROR", error: "Penyedia sandbox gagal memproses pekerjaan." };
  }
}
