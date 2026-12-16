
const TASK_PATTERNS = {
  coding: [
    "code",
    "coding",
    "program",
    "javascript",
    "python",
    "html",
    "css",
    "debug",
    "error"
  ],

  research: [
    "research",
    "analisis",
    "analysis",
    "cari informasi",
    "bandingkan",
    "riset"
  ],

  creative: [
    "buat gambar",
    "desain",
    "thumbnail",
    "cerita",
    "animasi",
    "video",
    "prompt"
  ],

  conversation: [
    "halo",
    "hai",
    "hello",
    "apa kabar"
  ]
};

export function classifyTask(message) {
  if (
    typeof message !== "string" ||
    !message.trim()
  ) {
    return {
      type: "unknown",
      confidence: 0
    };
  }

  const normalized = message.toLowerCase();

  for (const [type, keywords] of Object.entries(TASK_PATTERNS)) {
    const matched = keywords.some(keyword =>
      normalized.includes(keyword)
    );

    if (matched) {
      return {
        type,
        confidence: 0.75
      };
    }
  }

  return {
    type: "general",
    confidence: 0.5
  };
}
