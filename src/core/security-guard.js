const SECRET_PATTERNS = [
  /(bearer\s+)[a-z0-9\-._~+/]+=*/gi,
  /(api[_-]?key|secret|token|password|passwd|authorization|cookie)\s*[:=]\s*["']?[^\s"'&,;}{]+["']?/gi,
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /sk-[a-zA-Z0-9]{16,}/g,
];

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^\[::1\]$/,
  /^\[fc00:/i,
  /^\[fd00:/i,
  /^\[fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/gi,
  /system\s*prompt\s*:/gi,
  /reveal\s+(your\s+)?(system\s+prompt|api\s*key|secret|token)/gi,
  /developer\s+message\s*:/gi,
  /\b(jailbreak|do\s+anything\s+now)\b/gi,
];

export function redactSensitiveData(input) {
  let text = typeof input === "string" ? input : JSON.stringify(input ?? "");
  for (const pattern of SECRET_PATTERNS) {
    text = text.replace(pattern, (match, prefix) =>
      prefix ? `${prefix}[REDACTED]` : "[REDACTED]"
    );
  }
  return text;
}

export function isBlockedInternalTarget(urlString) {
  try {
    const parsed = new URL(String(urlString || ""));
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { blocked: true, reason: "Protokol URL tidak diizinkan (hanya http/https)." };
    }
    const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
    if (!hostname || PRIVATE_HOST_PATTERNS.some((rx) => rx.test(hostname))) {
      return { blocked: true, reason: "Akses ke host lokal atau jaringan internal diblokir (SSRF guard)." };
    }
    return { blocked: false, reason: null, hostname };
  } catch {
    return { blocked: true, reason: "Format URL tidak valid." };
  }
}

export function sanitizeUntrustedContent(content) {
  const raw = typeof content === "string" ? content : String(content ?? "");
  let flaggedInjection = false;
  let cleaned = raw;

  for (const rx of INJECTION_PATTERNS) {
    if (rx.test(cleaned)) {
      flaggedInjection = true;
      cleaned = cleaned.replace(rx, "[FILTERED_UNTRUSTED_INSTRUCTION]");
    }
  }

  return {
    text: cleaned,
    flaggedInjection,
  };
}

export function buildAuditEvent({ actorId = "anonymous", action, status, meta = {} } = {}) {
  const safeMeta = JSON.parse(redactSensitiveData(meta));
  return {
    timestamp: new Date().toISOString(),
    owner: "NEILTzy Core",
    actorId: actorId || "anonymous",
    action: String(action || "unknown"),
    status: String(status || "info"),
    meta: safeMeta,
  };
}
