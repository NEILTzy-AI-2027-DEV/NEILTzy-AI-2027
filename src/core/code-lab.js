const LANGUAGE_ALIASES = new Set(["javascript","js","typescript","ts","python","py","html","css","json","sql","bash","shell"]);
const RISK_PATTERNS = [
  { id:"dynamic-code-execution", pattern:/\b(eval|new Function)\s*\(/i, severity:"high", note:"Dynamic code execution needs isolation and explicit review." },
  { id:"shell-execution", pattern:/\b(exec|execSync|spawn|spawnSync)\s*\(/, severity:"high", note:"Shell/process execution must not run in the application request process." },
  { id:"hardcoded-secret", pattern:/(api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"']{8,}["']/i, severity:"high", note:"Possible hard-coded credential; rotate exposed credentials and use secret bindings." },
  { id:"unsafe-html", pattern:/innerHTML\s*=/, severity:"medium", note:"Check whether untrusted content can reach innerHTML; prefer textContent or safe templating." },
  { id:"sql-string-concat", pattern:/\b(SELECT|INSERT|UPDATE|DELETE)\b[^\n;]*\+\s*[a-z_$]/i, severity:"medium", note:"Use parameterized SQL statements rather than concatenating untrusted values." }
];

export function inspectCode(code, language = "javascript") {
  if (typeof code !== "string" || !code.trim()) return { valid:false, error:"Kode kosong atau tidak valid.", findings:[], testPlan:[] };
  if (code.length > 50000) return { valid:false, error:"Batas pemeriksaan adalah 50.000 karakter.", findings:[], testPlan:[] };
  const lang = String(language).toLowerCase();
  if (!LANGUAGE_ALIASES.has(lang)) return { valid:false, error:"Bahasa belum didukung oleh pemeriksa statis.", findings:[], testPlan:[] };
  const findings = RISK_PATTERNS.filter((item) => item.pattern.test(code)).map(({id,severity,note}) => ({id,severity,note}));
  const testPlan = [
    "Uji jalur sukses dengan input representatif.",
    "Uji input kosong, null, batas ukuran, dan tipe yang salah.",
    "Uji kegagalan dependency, timeout, serta respons tidak valid.",
    "Jalankan regression test untuk perilaku lama yang harus tetap terjaga."
  ];
  if (findings.length) testPlan.unshift("Tinjau dan selesaikan temuan keamanan sebelum menjalankan kode.");
  return { valid:true, language:lang, mode:"static-inspection-only", executed:false, findings, testPlan, note:"Pemeriksaan ini bukan compiler atau sandbox eksekusi dan tidak membuktikan kode bebas bug." };
}

export function buildCodeLabContext(message) {
  return [
    "CODE LAB POLICY:",
    "Inspect existing files and dependencies before suggesting edits. Prefer the smallest patch and include file paths.",
    "Never execute user-supplied code inside the chat request Worker. Use a separately isolated sandbox with resource limits for execution.",
    "Provide test cases and distinguish static inspection from tests that were actually run.",
    "Do not claim tests passed unless the test runner returned a successful result."
  ].join("\n");
}
