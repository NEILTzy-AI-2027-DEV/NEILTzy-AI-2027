const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_MAX_CALLS_PER_MINUTE = 30;

function sanitizeErrorMessage(err) {
  const msg = String(err?.message || "Kesalahan konektor API eksternal.");
  // Cegah kebocoran key/token/bearer bila error message memuat detail kredensial.
  return msg.replace(/(bearer\s+|key=|token=|api[_-]?key=)[^\s&"']+/gi, "[REDACTED]");
}

export class UniversalApiConnectorEngine {
  constructor(options = {}) {
    this.connectors = new Map();
    this.defaultTimeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
    this.maxCallsPerMinute = options.maxCallsPerMinute || DEFAULT_MAX_CALLS_PER_MINUTE;
    this.callHistory = new Map();
  }

  registerConnector(config = {}) {
    if (!config.id || typeof config.execute !== "function") {
      throw new Error("Konektor API memerlukan id dan fungsi execute.");
    }

    this.connectors.set(config.id, {
      id: config.id,
      name: config.name || config.id,
      allowedScopes: Array.isArray(config.allowedScopes) ? config.allowedScopes : ["*"],
      timeoutMs: config.timeoutMs || this.defaultTimeoutMs,
      maxCallsPerMinute: config.maxCallsPerMinute || this.maxCallsPerMinute,
      execute: config.execute,
    });
  }

  hasPermission(connector, grantedScopes = []) {
    if (connector.allowedScopes.includes("*")) return true;
    const scopeSet = new Set(Array.isArray(grantedScopes) ? grantedScopes : []);
    return connector.allowedScopes.some((req) => scopeSet.has(req) || scopeSet.has("*"));
  }

  checkRateLimit(connectorId, maxPerMinute) {
    const now = Date.now();
    const windowStart = now - 60_000;
    const recent = (this.callHistory.get(connectorId) || []).filter((ts) => ts > windowStart);

    if (recent.length >= maxPerMinute) {
      this.callHistory.set(connectorId, recent);
      return false;
    }

    recent.push(now);
    this.callHistory.set(connectorId, recent);
    return true;
  }

  async invoke(connectorId, payload = {}, context = {}) {
    const connector = this.connectors.get(connectorId);
    if (!connector) {
      return {
        ok: false,
        connectorId,
        code: "NOT_FOUND",
        error: `Konektor API '${connectorId}' tidak terdaftar.`,
      };
    }

    const scopes = context.grantedScopes || context.scopes || ["*"];
    if (!this.hasPermission(connector, scopes)) {
      return {
        ok: false,
        connectorId,
        code: "PERMISSION_DENIED",
        error: `Akses ditolak untuk konektor '${connectorId}'.`,
      };
    }

    if (!this.checkRateLimit(connectorId, connector.maxCallsPerMinute)) {
      return {
        ok: false,
        connectorId,
        code: "RATE_LIMITED",
        error: `Batas panggilan per menit tercapai untuk konektor '${connectorId}'.`,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), connector.timeoutMs);

    try {
      const data = await connector.execute({
        payload,
        context,
        signal: controller.signal,
      });

      return {
        ok: true,
        connectorId,
        data,
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        connectorId,
        code: err?.name === "AbortError" ? "TIMEOUT" : "EXECUTION_ERROR",
        error:
          err?.name === "AbortError"
            ? `Konektor '${connectorId}' melewati batas waktu ${connector.timeoutMs}ms.`
            : sanitizeErrorMessage(err),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createUniversalApiConnectorEngine(options) {
  return new UniversalApiConnectorEngine(options);
}
