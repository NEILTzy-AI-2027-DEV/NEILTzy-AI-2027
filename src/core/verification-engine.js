const TRUSTED_DOMAINS_HINT = [".gov", ".edu", ".org", "docs.", "developer.", "cloud.google.com", "cloudflare.com", "github.com"];

function scoreSourceCredibility(source = {}) {
  const url = String(source.url || "").toLowerCase();
  const label = String(source.source || "").toLowerCase();
  let score = 0.5;

  if (url.startsWith("https://")) score += 0.15;
  if (TRUSTED_DOMAINS_HINT.some((hint) => url.includes(hint) || label.includes(hint))) {
    score += 0.25;
  }
  if (!url) {
    score -= 0.2;
  }
  return Math.max(0.1, Math.min(1, Number(score.toFixed(2))));
}

export class VerificationEngine {
  verify({ claimSummary = "", sources = [], knowledgeMatches = [], referenceDate = null } = {}) {
    const normalizedSources = (Array.isArray(sources) ? sources : []).map((s) => ({
      title: s.title || "Sumber",
      url: s.url || "",
      source: s.source || "eksternal",
      publishedAt: s.publishedAt || null,
      credibility: scoreSourceCredibility(s),
    }));

    const hasExternalEvidence = normalizedSources.length > 0 || (Array.isArray(knowledgeMatches) && knowledgeMatches.length > 0);
    const unverifiedNotes = [];
    const conflicts = [];

    if (!hasExternalEvidence) {
      unverifiedNotes.push(
        "Belum ada bukti sumber eksternal atau dokumen terverifikasi yang dilampirkan; hindari mengklaim kepastian mutlak."
      );
    }

    // Deteksi indikasi inkonsistensi sederhana antar-snippet jika ada kontradiksi kata kunci berlawanan.
    const snippets = normalizedSources.map((s) => String(s.title || "")).join(" ").toLowerCase();
    if (snippets.includes("discontinued") && snippets.includes("active")) {
      conflicts.push("Terdapat indikasi status berbeda ('discontinued' vs 'active') pada sumber yang ditemukan.");
    }

    const datedSources = normalizedSources.filter((s) => Boolean(s.publishedAt));
    const avgCredibility =
      normalizedSources.length > 0
        ? Number(
            (
              normalizedSources.reduce((acc, item) => acc + item.credibility, 0) /
              normalizedSources.length
            ).toFixed(2)
          )
        : 0;

    let confidence = "low";
    if (hasExternalEvidence && normalizedSources.length >= 2 && conflicts.length === 0 && avgCredibility >= 0.65) {
      confidence = "high";
    } else if (hasExternalEvidence && conflicts.length === 0) {
      confidence = "medium";
    }

    return {
      ok: true,
      confidence,
      avgCredibility,
      referenceDate: referenceDate || new Date().toISOString().slice(0, 10),
      hasEvidence: hasExternalEvidence,
      datedSourceCount: datedSources.length,
      conflicts,
      unverifiedNotes,
      verifiedSources: normalizedSources,
      allowCertaintyClaim: hasExternalEvidence && conflicts.length === 0,
    };
  }
}

export function createVerificationEngine() {
  return new VerificationEngine();
}
