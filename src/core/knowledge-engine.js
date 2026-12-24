const DEFAULT_MAX_CHARS = 120000;
const DEFAULT_CHUNK_SIZE = 700;
const DEFAULT_CHUNK_OVERLAP = 100;

function decodeTextBytes(content) {
  if (typeof content === "string") return content;
  if (content instanceof ArrayBuffer || ArrayBuffer.isView(content)) {
    return new TextDecoder("utf-8", { fatal: false }).decode(content);
  }
  return String(content ?? "");
}

function extractReadableText(raw, ext = "") {
  const cleanExt = ext.toLowerCase().replace(/^\./, "");
  const text = decodeTextBytes(raw);

  if (cleanExt === "pdf") {
    // Ekstraksi teks ringan berbasis string/blok yang dapat dibaca di Worker tanpa dependensi berat.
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
    // Ekstraksi teks dari tag XML/teks yang terbaca bila data berupa XML/zip terdekompresi.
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
    this.chunkSize = options.chunkSize || DEFAULT_CHUNK_SIZE;
    this.chunkOverlap = options.chunkOverlap || DEFAULT_CHUNK_OVERLAP;
    this.chunks = [];
  }

  ingestDocument(doc = {}) {
    const name = String(doc.name || "dokumen");
    const ext = String(doc.ext || name.split(".").pop() || "txt").toLowerCase();

    if (!this.allowedExtensions.has(ext)) {
      return {
        ok: false,
        error: `Format dokumen .${ext} tidak diizinkan oleh Knowledge Engine.`,
        chunksAdded: 0,
      };
    }

    const extracted = extractReadableText(doc.content, ext);
    if (!extracted) {
      return {
        ok: false,
        error: `Tidak ada teks yang dapat dibaca dari ${name}.`,
        chunksAdded: 0,
      };
    }

    const boundedText = extracted.slice(0, this.maxChars);
    const created = this._chunkText(boundedText, {
      docId: doc.id || name,
      docName: name,
      ext,
    });

    this.chunks.push(...created);

    return {
      ok: true,
      docName: name,
      ext,
      truncated: extracted.length > this.maxChars,
      chunksAdded: created.length,
      totalChunks: this.chunks.length,
    };
  }

  retrieve(query, options = {}) {
    const topK = options.topK || 4;
    const terms = String(query || "")
      .toLowerCase()
      .split(/[^a-z0-9\u00C0-\u024F_]+/i)
      .filter((t) => t.length > 2);

    if (this.chunks.length === 0) {
      return { query, matches: [], contextText: "" };
    }

    if (terms.length === 0) {
      const fallbackMatches = this.chunks.slice(0, topK).map((c) => ({ ...c, score: 1 }));
      return {
        query,
        matches: fallbackMatches,
        contextText: fallbackMatches.map((m) => `[${m.docName}] ${m.text}`).join("\n\n"),
      };
    }

    const scored = this.chunks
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
