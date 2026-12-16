
const TASK_PATTERNS = {
  coding: [
    "code", "kode", "coding", "program",
    "javascript", "python", "html", "css",
    "debug", "error", "bug", "api"
  ],

  research: [
    "research", "analisis", "analysis",
    "cari informasi", "bandingkan",
    "riset", "evaluasi", "penelitian"
  ],

  creative: [
    "buat gambar", "desain", "thumbnail",
    "cerita", "animasi", "video",
    "prompt", "ilustrasi"
  ],

  conversation: [
    "halo", "hai", "hello",
    "apa kabar", "terima kasih"
  ],

  reasoning: [
    "mengapa", "kenapa", "bagaimana",
    "jelaskan", "hitung", "pecahkan masalah",
    "strategi", "keputusan"
  ]
};

export function classifyTask(message) {
  if (
    typeof message !== "string" ||
    !message.trim()
  ) {
    return {
      type: "unknown",
      category: "unknown",
      confidence: 0,
      complexity: "unknown"
    };
  }

  const normalized = message.toLowerCase();

  for (const [category, keywords] of Object.entries(TASK_PATTERNS)) {
    const matched = keywords.some(keyword =>
      normalized.includes(keyword)
    );

    if (matched) {
      return {
        type: category,
        category,
        confidence: 0.75,
        complexity:
          message.length > 1500 ? "high" :
          message.length > 500 ? "medium" : "normal"
      };
    }
  }

  return {
    type: "general",
    category: "general",
    confidence: 0.5,
    complexity:
      message.length > 1500 ? "high" :
      message.length > 500 ? "medium" : "normal"
  };
}
