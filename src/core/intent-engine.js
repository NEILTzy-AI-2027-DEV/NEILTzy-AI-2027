const RULES = [
  ["coding", /\b(code|coding|kode|program|debug|bug|javascript|python|html|css)\b/i],
  ["mathematics", /\b(hitung|kalkulasi|berapa hasil|konversi)\b/i],
  ["research", /\b(riset|research|sumber|referensi|terbaru|bandingkan|fakta)\b/i],
  ["reasoning", /\b(mengapa|kenapa|analisis|analisa|logika|strategi|simpulkan)\b/i],
  ["creative", /\b(desain|gambar|thumbnail|cerita|prompt|ide kreatif)\b/i]
];
export function detectIntent(message) {
  if (typeof message !== "string" || !message.trim()) return { type:"invalid", confidence:0, signals:[] };
  const matches = RULES.filter(([, pattern]) => pattern.test(message)).map(([type]) => type);
  return { type: matches[0] || "conversation", confidence: matches.length ? 0.72 : 0.45, signals:matches, needsTeacher: !["mathematics"].includes(matches[0]) };
}
