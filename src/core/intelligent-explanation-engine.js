export class IntelligentExplanationEngine {
  buildExplanation({
    topic = "",
    rawFindings = "",
    verification = null,
    sources = [],
    language = "id",
    style = "structured",
    audienceMode = "chat",
  } = {}) {
    const cleanTopic = String(topic || "Topik").trim();
    const cleanFindings = String(rawFindings || "").trim();
    const validSources = (Array.isArray(sources) ? sources : []).filter((s) => s && s.url);

    const isEnglish = String(language).toLowerCase().startsWith("en");
    const confidence = verification?.confidence || "low";
    const notes = Array.isArray(verification?.unverifiedNotes) ? verification.unverifiedNotes : [];
    const conflicts = Array.isArray(verification?.conflicts) ? verification.conflicts : [];

    const header = isEnglish
      ? `### ${cleanTopic} (${audienceMode === "dashboard" ? "Dashboard Summary" : "Explanation"})`
      : `### ${cleanTopic} (${audienceMode === "dashboard" ? "Ringkasan Dashboard" : "Penjelasan"})`;

    const bodyText = cleanFindings
      ? cleanFindings
      : isEnglish
        ? "No verified external details were attached for this request. Provide context, a document, or a search query to generate a grounded analysis."
        : "Belum ada detail sumber terverifikasi yang terlampir pada permintaan ini. Sertakan konteks, dokumen, atau kueri pencarian agar analisis lebih akurat.";

    const statusLine = isEnglish
      ? `Verification status: **${confidence}**${conflicts.length > 0 ? ` | Conflicts: ${conflicts.join("; ")}` : ""}.`
      : `Status verifikasi: **${confidence}**${conflicts.length > 0 ? ` | Catatan perbedaan: ${conflicts.join("; ")}` : ""}.`;

    const caveatsBlock =
      notes.length > 0
        ? `\n\n${isEnglish ? "**Unverified / Caveats:**" : "**Catatan Belum Terverifikasi:**"}\n${notes.map((n) => `- ${n}`).join("\n")}`
        : "";

    const referencesBlock =
      validSources.length > 0
        ? `\n\n${isEnglish ? "**References:**" : "**Referensi Sumber:**"}\n${validSources
            .map((s) => `- [${s.title || s.source || "Sumber"}](${s.url})`)
            .join("\n")}`
        : "";

    const formatted =
      style === "step-by-step"
        ? `${header}\n\n1. **${isEnglish ? "Core Point" : "Inti Utama"}:** ${bodyText}\n2. **${isEnglish ? "Verification" : "Verifikasi"}:** ${statusLine}${caveatsBlock}${referencesBlock}`
        : `${header}\n\n${bodyText}\n\n${statusLine}${caveatsBlock}${referencesBlock}`;

    return {
      ok: true,
      language,
      style,
      audienceMode,
      text: formatted,
      sources: validSources,
    };
  }
}

export function createIntelligentExplanationEngine() {
  return new IntelligentExplanationEngine();
}
