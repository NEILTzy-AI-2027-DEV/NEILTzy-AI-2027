import { redactSensitiveData, isBlockedInternalTarget, buildAuditEvent } from "./security-guard.js";

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_MAX_CALLS_PER_MINUTE = 30;
const DEFAULT_MAX_RETRIES = 1;

export class UniversalApiConnectorEngine {
  constructor(options = {}) {
    this.connectors = new Map();
    this.defaultTimeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
    this.maxCallsPerMinute = options.maxCallsPerMinute || DEFAULT_MAX_CALLS_PER_MINUTE;
    this.maxRetries = Number.isInteger(options.maxRetries) ? options.maxRetries : DEFAULT_MAX_RETRIES;
    this.resolveHostFn = typeof options.resolveHostFn === "function" ? options.resolveHostFn : null;
    this.callHistory = new Map();
    this.auditLogs = [];
  }

  _recordAudit(actorId, connectorId, status, meta = {}) {
    const ev = buildAuditEvent({
      actorId,
      action: `connector:${connectorId}`,
      status,
      meta,
    });
    this.auditLogs.push(ev);
    if (this.auditLogs.length > 200) this.auditLogs.shift();
    return ev;
  }

  registerConnector(config = {}) {
    if (!config.id || typeof config.execute !== "function") {
      throw new Error("Konektor API memerlukan id dan fungsi execute.");
    }

    const explicitScopes = Array.isArray(config.allowedScopes) ? config.allowedScopes : [];

    this.connectors.set(config.id, {
      id: config.id,
      name: config.name || config.id,
      allowedScopes: explicitScopes,
      timeoutMs: config.timeoutMs || this.defaultTimeoutMs,
      maxCallsPerMinute: config.maxCallsPerMinute || this.maxCallsPerMinute,
      maxRetries: Number.isInteger(config.maxRetries) ? config.maxRetries : this.maxRetries,
      execute: config.execute,
    });
  }

  hasPermission(connector, grantedScopes = []) {
    if (!Array.isArray(connector.allowedScopes) || connector.allowedScopes.length === 0) {
      return false;
    }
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

  async _validateTargetUrl(payload = {}, context = {}) {
    const candidateUrl = payload?.url || context?.targetUrl;
    if (!candidateUrl) return { ok: true };

    const check = isBlockedInternalTarget(candidateUrl);
    if (check.blocked) {
      return { ok: false, code: "SSRF_BLOCKED", error: check.reason };
    }

    if (this.resolveHostFn && check.hostname) {
      try {
        const resolvedIps = await this.resolveHostFn(check.hostname);
        const ipList = Array.isArray(resolvedIps) ? resolvedIps : [resolvedIps];
        for (const ip of ipList) {
          const ipCheck = isBlockedInternalTarget(`http://${String(ip).replace(/^\[|\]$/g, "")}`);
          if (ipCheck.blocked) {
            return {
              ok: false,
              code: "DNS_REBINDING_BLOCKED",
              error: "Resolusi IP mengarah ke jaringan internal/privat (DNS rebinding guard).",
            };
          }
        }
      } catch {
        return { ok: false, code: "DNS_RESOLUTION_FAILED", error: "Gagal memverifikasi resolusi host tujuan." };
      }
    }

    return { ok: true };
  }

  async invoke(connectorId, payload = {}, context = {}) {
    let lastError = null;
    const actorId = String(context.userId || "anonymous-guest");
    const connector = this.connectors.get(connectorId);

    if (!connector) {
      this._recordAudit(actorId, connectorId, "denied", { code: "NOT_FOUND" });
      return {
        ok: false,
        connectorId,
        code: "NOT_FOUND",
        error: `Konektor API '${connectorId}' tidak terdaftar.`,
      };
    }

    const scopes = context.grantedScopes || context.scopes || [];
    if (!this.hasPermission(connector, scopes)) {
      this._recordAudit(actorId, connectorId, "denied", { code: "PERMISSION_DENIED" });
      return {
        ok: false,
        connectorId,
        code: "PERMISSION_DENIED",
        error: `Akses ditolak secara default-deny untuk konektor '${connectorId}'.`,
      };
    }

    const urlCheck = await this._validateTargetUrl(payload, context);
    if (!urlCheck.ok) {
      this._recordAudit(actorId, connectorId, "blocked", { code: urlCheck.code });
      return { ok: false, connectorId, code: urlCheck.code, error: urlCheck.error };
    }
    if (typeof this.checkRateLimit === "function" && !this.checkRateLimit(connectorId, connector.maxCallsPerMinute || this.maxCallsPerMinute)) {
      this._recordAudit(actorId, connectorId, "rate_limited", { code: "RATE_LIMITED" });
      return { ok: false, connectorId, code: "RATE_LIMITED", error: "Batas panggilan konektor per menit terlampaui." };
    }
    const maxRetries = Math.max(0, Number(connector.maxRetries ?? this.maxRetries ?? 2));
    const timeoutMs = Math.max(50, Number(connector.timeoutMs ?? this.timeoutMs ?? 5000));
    const retryDelayMs = Math.max(0, Number(connector.retryDelayMs ?? this.retryDelayMs ?? 25));
    let timedOut = false;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      try {
        const execContext = { ...context, signal: controller.signal, attempt };
        const data = await connector.execute(payload, execContext);

        const redirectTarget = data?.redirectUrl || data?.location;
        if (redirectTarget) {
          const redirCheck = await this._validateTargetUrl({ url: redirectTarget }, execContext);
          if (!redirCheck.ok) {
            this._recordAudit(actorId, connectorId, "blocked", { code: redirCheck.code, redirect: true });
            return { ok: false, connectorId, code: redirCheck.code, error: redirCheck.error };
          }
        }

        this._recordAudit(actorId, connectorId, "allowed", { code: "OK", attempts: attempt + 1 });
        return { ok: true, connectorId, data };
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries && retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
        }
      } finally {
        clearTimeout(timer);
      }
    }

    if (timedOut) {
      this._recordAudit(actorId, connectorId, "timeout", { code: "TIMEOUT", attempts: maxRetries + 1 });
      return {
        ok: false,
        connectorId,
        code: "TIMEOUT",
        error: redactSensitiveData(lastError?.message || `Eksekusi konektor melebihi batas waktu ${timeoutMs}ms.`)
      };
    }

    return {
      ok: false,
      code: "EXECUTION_ERROR",
      error: redactSensitiveData(lastError?.message || "Gagal mengeksekusi konektor."),
    };
  }
}

export function createUniversalApiConnectorEngine(options) {
  return new UniversalApiConnectorEngine(options);
}
