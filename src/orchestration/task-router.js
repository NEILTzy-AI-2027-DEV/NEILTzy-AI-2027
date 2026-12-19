const RULES = [
 ["coding", /\b(code|kode|debug|program|javascript|python|typescript)\b/i],
 ["research", /\b(research|riset|sumber|referensi|cari|terbaru)\b/i],
 ["mathematics", /\b(hitung|kalkulasi|berapa hasil|konversi)\b/i],
 ["reasoning", /\b(analisis|analisa|logika|mengapa|kenapa|simpulkan)\b/i],
 ["creative", /\b(desain|gambar|thumbnail|video|prompt kreatif)\b/i]
];
export function routeTask(message) {
 if(typeof message!=="string"||!message.trim())return {category:"invalid",confidence:0,signals:[]};
 const matches=RULES.filter(([,rx])=>rx.test(message)).map(([name])=>name);
 return {category:matches[0]||"conversation",confidence:matches.length?0.7:0.4,signals:matches,classifier:"rules_v1"};
}