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

const BLOCKED_METADATA_HOSTS = new Set([
  "169.254.169.254",
  "169.254.170.2",
  "100.100.100.200",
  "metadata.google.internal",
  "metadata.goog",
  "fd00:ec2::254"
]);

const BLOCKED_PORTS = new Set([
  21, 22, 23, 25, 445, 1433, 1521, 2375, 2376, 3306, 3389, 5432, 5984, 6379, 8080, 9000, 9200, 11211, 27017
]);

function isBlockedIpLiteral(host) {
  const clean = String(host || "").replace(/^[|]$/g, "").toLowerCase();
  if (!clean) return true;
  if (BLOCKED_METADATA_HOSTS.has(clean)) return true;

  // IPv4-mapped IPv6 (::ffff:127.0.0.1 atau ::ffff:7f00:1)
  const v4MappedMatch = clean.match(/^::ffff:([0-9.]+)$/);
  if (v4MappedMatch) {
    return isBlockedIpLiteral(v4MappedMatch[1]);
  }
  const v4MappedHexMatch = clean.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (v4MappedHexMatch) {
    const hi = parseInt(v4MappedHexMatch[1], 16);
    const lo = parseInt(v4MappedHexMatch[2], 16);
    const ip4 = [(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255].join(".");
    return isBlockedIpLiteral(ip4);
  }

  // IPv6 loopback, unspecified, link-local (fe80::/10), unique-local (fc00::/7)
  if (
    clean === "::1" ||
    clean === "::" ||
    clean === "0:0:0:0:0:0:0:1" ||
    clean === "0:0:0:0:0:0:0:0" ||
    /^fe[89ab][0-9a-f]*:/i.test(clean) ||
    /^f[cd][0-9a-f]{2}:/i.test(clean)
  ) {
    return true;
  }

  // IPv4 octets
  const octets = clean.split(".");
  if (octets.length === 4 && octets.every((o) => /^[0-9]{1,3}$/.test(o))) {
    const nums = octets.map(Number);
    if (nums.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = nums;
    if (a === 0 || a === 10 || a === 127) return true; // unspecified, RFC1918, loopback
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / metadata
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
    if (a >= 224) return true; // multicast/reserved
  }

  return false;
}

export function isBlockedInternalTarget(urlString) {
  try {
    const parsed = new URL(String(urlString || ""));
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { blocked: true, reason: "Protokol URL tidak diizinkan (hanya http/https)." };
    }

    const port = parsed.port ? Number(parsed.port) : (parsed.protocol === "https:" ? 443 : 80);
    if (!Number.isInteger(port) || port <= 0 || port > 65535 || BLOCKED_PORTS.has(port)) {
      return { blocked: true, reason: `Port ${parsed.port || port} diblokir oleh kebijakan SSRF.` };
    }

    const hostname = parsed.hostname.replace(/^[|]$/g, "").toLowerCase();
    if (!hostname || isBlockedIpLiteral(hostname) || PRIVATE_HOST_PATTERNS.some((rx) => rx.test(hostname))) {
      return { blocked: true, reason: "Akses ke host lokal, metadata, atau jaringan internal diblokir (SSRF guard)." };
    }

    return { blocked: false, reason: null, hostname, port };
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
