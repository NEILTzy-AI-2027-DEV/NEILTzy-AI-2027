import { sanitizeUntrustedContent, buildAuditEvent } from "./security-guard.js";

const DEFAULT_MAX_CHARS = 120000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const DEFAULT_CHUNK_SIZE = 700;
const DEFAULT_CHUNK_OVERLAP = 100;

const ALLOWED_MIME_BY_EXT = {
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain"],
  csv: ["text/csv", "text/plain", "application/csv"],
  pdf: ["application/pdf"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/octet-stream",
  ],
  xls: ["application/vnd.ms-excel", "application/octet-stream"],
  ods: ["application/vnd.oasis.opendocument.spreadsheet", "application/octet-stream"],
};

function toUint8Array(content) {
  if (content instanceof Uint8Array) return content;
  if (ArrayBuffer.isView(content)) {
    return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
  }
  if (content instanceof ArrayBuffer) {
    return new Uint8Array(content);
  }
  return new TextEncoder().encode(String(content ?? ""));
}

function hasDangerousExecutableSignature(bytes) {
  if (!bytes || bytes.length < 2) return false;
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) return true;
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return true;
  }
  if (bytes.length >= 4 && bytes[0] === 0xfe && bytes[1] === 0xed && bytes[2] === 0xfa) {
    return true;
  }
  return false;
}

function validateSignature(ext, bytes) {
  if (hasDangerousExecutableSignature(bytes)) {
    return { ok: false, reason: "Signature file executable/biner berbahaya terdeteksi." };
  }
  if (ext === "pdf") {
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    if (header !== "%PDF-") {
      return { ok: false, reason: "Signature file PDF tidak valid." };
    }
  }
  if (ext === "docx" || ext === "xlsx") {
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
      return { ok: false, reason: `Signature arsip ZIP untuk .${ext} tidak valid.` };
    }
  }
  return { ok: true, reason: null };
}

function extractReadableText(bytes, ext = "") {
  const cleanExt = ext.toLowerCase().replace(/^\./, "");
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);

  if (cleanExt === "pdf") {
    const matches = text.match(/\(([^()\\]{2,200})\)/g) || [];
    const extracted = matches
      .map((m) => m.slice(1, -1).replace(/\\([()\\])/g, "$1"))
      .join(" ");
    const fallbackPrintable = text.replace(/[^\x20-\x7E\n\r\t]/g, " ");
    return (extracted.trim().length > 40 ? extracted : fallbackPrintable)
      .replace(/\s+/g, " ")
      .trim();
  }

  if (cleanExt === "docx" || cleanExt === "xlsx" || cleanExt === "xls" || cleanExt === "ods") {
    const withoutTags = text.replace(/<[^>]+>/g, " ");
    return withoutTags.replace(/\s+/g, " ").trim();
  }

  return text.replace(/\r\n/g, "\n").trim();
}

export class KnowledgeEngine {
  constructor(options = {}) {
    this.allowedExtensions = new Set(
      (options.allowedExtensions || ["txt", "csv", "pdf", "docx", "xlsx", "xls", "ods", "md"]).map(
        (e) => e.toLowerCase().replace(/^\./, "")
      )
    );
    this.maxChars = options.maxChars || DEFAULT_MAX_CHARS;
    this.maxBytes = options.maxBytes || DEFAULT_MAX_BYTES;
    this.chunkSize = options.chunkSize || DEFAULT_CHUNK_SIZE;
    this.chunkOverlap = options.chunkOverlap || DEFAULT_CHUNK_OVERLAP;
    this.scannerEndpoint = options.scannerEndpoint || null;
    this.scanTimeoutMs = options.scanTimeoutMs || 4000;
    this.failClosedOnScannerError = options.failClosedOnScannerError !== false;
    this.chunks = [];
    this.auditLogs = [];
  }

  _recordAudit(ownerId, action, status, meta = {}) {
    const ev = buildAuditEvent({ actorId: ownerId, action: `knowledge:${action}`, status, meta });
    this.auditLogs.push(ev);
    if (this.auditLogs.length > 200) this.auditLogs.shift();
    return ev;
  }

  async scanQuarantinedFile(doc, bytes, ownerId) {
    const rawPreview = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 4096));
    if (rawPreview.includes("EICAR-STANDARD-ANTIVIRUS-TEST-FILE")) {
      return { clean: false, engine: "quarantine-heuristic", reason: "Signature uji malware EICAR terdeteksi." };
    }

    if (typeof doc?.scannerHandler === "function") {
      try {
        const res = await doc.scannerHandler({ name: doc.name, ext: doc.ext, bytes, ownerId });
        if (!res || typeof res !== "object") {
          return { clean: false, engine: "isolated-clamav", reason: "Verdict scanner tidak valid (fail-closed)." };
        }
        if (res.infected === true) {
          return { clean: false, engine: "isolated-clamav", reason: res.reason || "File ditandai berbahaya oleh scanner." };
        }
        if (res.infected !== false) {
          return { clean: false, engine: "isolated-clamav", reason: "Verdict scanner tidak eksplisit bersih (fail-closed)." };
        }
        return { clean: true, engine: "isolated-clamav", reason: null };
      } catch (err) {
        return { clean: false, engine: "isolated-clamav", reason: `Pemindaian gagal (fail-closed): ${err?.message || "error"}` };
      }
    }

    if (this.scannerEndpoint) {
      const controller = new AbortController();
      const timeoutMs = Number(this.scanTimeoutMs) > 0 ? Number(this.scanTimeoutMs) : 5000;
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const resp = await fetch(this.scannerEndpoint, {
          method: "POST",
          headers: { "content-type": "application/octet-stream", "x-file-name": String(doc?.name || "upload") },
          body: bytes,
          signal: controller.signal
        });
        if (!resp.ok) {
          return { clean: false, engine: "clamav-service", reason: `Layanan ClamAV mengembalikan status ${resp.status} (fail-closed).` };
        }
        const verdict = await resp.json().catch(() => null);
        if (!verdict || typeof verdict !== "object") {
          return { clean: false, engine: "clamav-service", reason: "Respons verdict ClamAV tidak valid (fail-closed)." };
        }
        if (verdict.infected === true) {
          return { clean: false, engine: "clamav-service", reason: verdict.signature || verdict.reason || "Ancaman terdeteksi ClamAV." };
        }
        if (verdict.infected !== false) {
          return { clean: false, engine: "clamav-service", reason: "Verdict ClamAV tidak eksplisit bersih (fail-closed)." };
        }
        return { clean: true, engine: "clamav-service", reason: null };
      } catch (err) {
        return { clean: false, engine: "clamav-service", reason: `Koneksi/pemindaian ClamAV gagal (fail-closed): ${err?.message || "error"}` };
      } finally {
        clearTimeout(timer);
      }
    }

    return { clean: false, engine: "clamav-unconfigured", reason: "Scanner ClamAV belum dikonfigurasi (fail-closed)." };
  }

  async ingestDocument(doc = {}, context = {}) {
    const ownerId = String(doc.ownerId || context.userId || "anonymous-guest");
    const name = String(doc.name || "dokumen");
    const ext = String(doc.ext || name.split(".").pop() || "txt").toLowerCase();
    const mimeType = doc.mimeType ? String(doc.mimeType).toLowerCase() : null;

    if (!this.allowedExtensions.has(ext)) {
      this._recordAudit(ownerId, "ingest", "rejected", { name, ext, reason: "unsupported_extension" });
      return {
        ok: false,
        quarantined: true,
        error: `Format dokumen .${ext} tidak diizinkan oleh Knowledge Engine.`,
        chunksAdded: 0,
      };
    }

    if (mimeType && ALLOWED_MIME_BY_EXT[ext] && !ALLOWED_MIME_BY_EXT[ext].includes(mimeType)) {
      this._recordAudit(ownerId, "ingest", "rejected", { name, ext, mimeType, reason: "mime_mismatch" });
      return {
        ok: false,
        quarantined: true,
        error: `Tipe MIME '${mimeType}' tidak sesuai untuk ekstensi .${ext}.`,
        chunksAdded: 0,
      };
    }

    const bytes = toUint8Array(doc.content);
    if (bytes.byteLength === 0) {
      return { ok: false, quarantined: false, error: `Dokumen ${name} kosong.`, chunksAdded: 0 };
    }

    if (bytes.byteLength > this.maxBytes) {
      this._recordAudit(ownerId, "ingest", "rejected", { name, bytes: bytes.byteLength, reason: "size_exceeded" });
      return {
        ok: false,
        quarantined: true,
        error: `Ukuran dokumen melebihi batas maksimum (${this.maxBytes} byte).`,
        chunksAdded: 0,
      };
    }

    const sigCheck = validateSignature(ext, bytes);
    if (!sigCheck.ok) {
      this._recordAudit(ownerId, "ingest", "rejected", { name, ext, reason: "invalid_signature" });
      return {
        ok: false,
        quarantined: true,
        error: sigCheck.reason,
        chunksAdded: 0,
      };
    }

    const scanResult = await this.scanQuarantinedFile({ ...doc, name, ext }, bytes, ownerId);
    if (!scanResult.clean) {
      this._recordAudit(ownerId, "scan", "quarantined_blocked", {
        name,
        scanner: scanResult.engine,
        reason: scanResult.reason,
      });
      return {
        ok: false,
        quarantined: true,
        error: `File dikarantina dan ditolak: ${scanResult.reason}`,
        chunksAdded: 0,
      };
    }

    const extracted = extractReadableText(bytes, ext);
    if (!extracted) {
      return {
        ok: false,
        quarantined: false,
        error: `Tidak ada teks yang dapat dibaca dari ${name}.`,
        chunksAdded: 0,
      };
    }

    const boundedText = extracted.slice(0, this.maxChars);
    const sanitized = sanitizeUntrustedContent(boundedText);
    const created = this._chunkText(sanitized.text, {
      docId: doc.id || `${ownerId}:${name}`,
      docName: name,
      ext,
      ownerId,
      flaggedInjection: sanitized.flaggedInjection,
    });

    this.chunks.push(...created);
    this._recordAudit(ownerId, "ingest", "accepted", {
      name,
      chunksAdded: created.length,
      flaggedInjection: sanitized.flaggedInjection,
    });

    return {
      ok: true,
      ownerId,
      docName: name,
      ext,
      quarantined: false,
      flaggedInjection: sanitized.flaggedInjection,
      truncated: extracted.length > this.maxChars,
      chunksAdded: created.length,
      totalChunks: this.chunks.filter((c) => c.ownerId === ownerId).length,
    };
  }

  retrieve(query, options = {}) {
    const ownerId = String(options.ownerId || options.userId || "anonymous-guest");
    const topK = options.topK || 4;
    const scopedChunks = this.chunks.filter((c) => c.ownerId === ownerId);

    if (scopedChunks.length === 0) {
      return { query, ownerId, matches: [], contextText: "" };
    }

    const terms = String(query || "")
      .toLowerCase()
      .split(/[^a-z0-9\u00C0-\u024F_]+/i)
      .filter((t) => t.length > 2);

    if (terms.length === 0) {
      const fallbackMatches = scopedChunks.slice(0, topK).map((c) => ({ ...c, score: 1 }));
      return {
        query,
        ownerId,
        matches: fallbackMatches,
        contextText: fallbackMatches.map((m) => `[${m.docName}] ${m.text}`).join("\n\n"),
      };
    }

    const scored = scopedChunks
      .map((chunk) => {
        const lower = chunk.text.toLowerCase();
        let score = 0;
        for (const term of terms) {
          const matches = lower.match(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"));
          if (matches) score += matches.length;
        }
        return { ...chunk, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return {
      query,
      ownerId,
      matches: scored,
      contextText: scored.map((m) => `[${m.docName} | skor:${m.score}] ${m.text}`).join("\n\n"),
    };
  }

  _chunkText(text, meta) {
    const chunks = [];
    let start = 0;
    let index = 0;
    const step = Math.max(100, this.chunkSize - this.chunkOverlap);

    while (start < text.length) {
      const slice = text.slice(start, start + this.chunkSize).trim();
      if (slice) {
        chunks.push({
          id: `${meta.docId}#${index}`,
          docId: meta.docId,
          docName: meta.docName,
          ext: meta.ext,
          ownerId: meta.ownerId,
          flaggedInjection: meta.flaggedInjection,
          index,
          text: slice,
        });
        index += 1;
      }
      start += step;
    }

    return chunks;
  }
}

export function createKnowledgeEngine(options) {
  return new KnowledgeEngine(options);
}
