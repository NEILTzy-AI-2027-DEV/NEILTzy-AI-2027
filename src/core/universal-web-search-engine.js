const DEFAULT_TIMEOUT_MS = 8000;

export class UniversalWebSearchEngine {
  constructor(options = {}) {
    this.providers = Array.isArray(options.providers) ? options.providers : [];
    this.timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
    this.cacheTtlSeconds = options.cacheTtlSeconds || 900;
  }

  registerProvider(name, handler) {
    if (!name || typeof handler !== "function") {
      throw new Error("Provider pencarian memerlukan nama dan fungsi handler.");
    }
    this.providers = this.providers.filter((p) => p.name !== name);
    this.providers.push({ name, handler });
  }

  async search(query, context = {}) {
    const cleanQuery = typeof query === "string" ? query.trim() : "";
    if (!cleanQuery) {
      return {
        ok: false,
        provider: null,
        results: [],
        sources: [],
        warnings: ["Query pencarian kosong."],
      };
    }

    const db = context.env?.DB;
    const cacheKey = `uisc:search:${cleanQuery.toLowerCase()}`;

    if (db) {
      try {
        const cached = await this._readCache(db, cacheKey);
        if (cached) {
          return { ...cached, cached: true };
        }
      } catch {
        // Cache D1 gagal dibaca bukan error fatal; lanjut ke provider langsung.
      }
    }

    const warnings = [];
    const mergedResults = [];
    const seenUrls = new Set();

    for (const provider of this.providers) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const rawItems = await provider.handler({
          query: cleanQuery,
          context,
          signal: controller.signal,
        });

        const normalized = Array.isArray(rawItems) ? rawItems : [];
        for (const item of normalized) {
          const url = typeof item?.url === "string" ? item.url.trim() : "";
          if (url && seenUrls.has(url)) continue;
          if (url) seenUrls.add(url);

          mergedResults.push({
            title: String(item?.title || "Sumber Publik").trim(),
            url,
            snippet: String(item?.snippet || "").trim(),
            source: String(item?.source || provider.name).trim(),
            publishedAt: item?.publishedAt || null,
          });
        }

        if (mergedResults.length > 0) {
          const payload = {
            ok: true,
            provider: provider.name,
            results: mergedResults.slice(0, context.limit || 8),
            sources: mergedResults
              .slice(0, context.limit || 8)
              .filter((r) => Boolean(r.url))
              .map((r) => ({ title: r.title, url: r.url, source: r.source })),
            warnings,
            cached: false,
          };

          if (db) {
            try {
              await this._writeCache(db, cacheKey, payload);
            } catch {
              // Abaikan kegagalan tulis cache agar respons utama tetap jalan.
            }
          }
          return payload;
        }
      } catch (err) {
        const reason =
          err?.name === "AbortError"
            ? `Timeout pada provider ${provider.name}`
            : `Provider ${provider.name} tidak tersedia`;
        warnings.push(reason);
      } finally {
        clearTimeout(timer);
      }
    }

    return {
      ok: false,
      provider: null,
      results: [],
      sources: [],
      warnings:
        warnings.length > 0
          ? warnings
          : ["Belum ada provider pencarian web aktif atau hasil tidak ditemukan."],
      cached: false,
    };
  }

  async _readCache(db, key) {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS uic_search_cache (cache_key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, expires_at INTEGER NOT NULL)"
      )
      .run();

    const now = Math.floor(Date.now() / 1000);
    const row = await db
      .prepare("SELECT payload_json, expires_at FROM uic_search_cache WHERE cache_key = ?")
      .bind(key)
      .first();

    if (!row || Number(row.expires_at) <= now) return null;
    return JSON.parse(row.payload_json);
  }

  async _writeCache(db, key, payload) {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS uic_search_cache (cache_key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, expires_at INTEGER NOT NULL)"
      )
      .run();

    const expiresAt = Math.floor(Date.now() / 1000) + this.cacheTtlSeconds;
    await db
      .prepare(
        "INSERT INTO uic_search_cache (cache_key, payload_json, expires_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, expires_at = excluded.expires_at"
      )
      .bind(key, JSON.stringify(payload), expiresAt)
      .run();
  }
}

export function createUniversalWebSearchEngine(options) {
  return new UniversalWebSearchEngine(options);
}
