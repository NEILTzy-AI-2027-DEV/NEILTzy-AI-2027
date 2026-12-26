export class ResourceBudget {
  #limits;
  #usage = new Map();

  constructor({ maxRequests = 100, maxUnits = 100000, windowMs = 60_000 } = {}) {
    for (const value of [maxRequests, maxUnits, windowMs]) {
      if (!Number.isSafeInteger(value) || value <= 0) throw new TypeError("positive_integer_limits_required");
    }
    this.#limits = { maxRequests, maxUnits, windowMs };
  }

  reserve({ tenantId, units = 1, now = Date.now() } = {}) {
    if (!tenantId || !Number.isSafeInteger(units) || units <= 0) {
      return { allowed: false, reason: "invalid_budget_request" };
    }
    const current = this.#usage.get(tenantId);
    const state = !current || now - current.startedAt >= this.#limits.windowMs
      ? { startedAt: now, requests: 0, units: 0 }
      : current;
    if (state.requests + 1 > this.#limits.maxRequests || state.units + units > this.#limits.maxUnits) {
      this.#usage.set(tenantId, state);
      return { allowed: false, reason: "budget_exceeded", remainingRequests: Math.max(0, this.#limits.maxRequests - state.requests), remainingUnits: Math.max(0, this.#limits.maxUnits - state.units) };
    }
    state.requests += 1;
    state.units += units;
    this.#usage.set(tenantId, state);
    return { allowed: true, remainingRequests: this.#limits.maxRequests - state.requests, remainingUnits: this.#limits.maxUnits - state.units };
  }
}

// This is a deterministic in-process policy primitive, not a distributed quota store.
// Production limits must be enforced atomically in shared storage (for example D1,
// Durable Objects, or a dedicated quota service) before execution.
