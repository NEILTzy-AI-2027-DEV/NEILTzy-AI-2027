const TOKEN_RE = /\s*([0-9]+(?:[.,][0-9]+)?|\*\*|×|÷|[+\-*/^():]|[^\s])\s*/g;

function normalizeNumericToken(raw) {
  // Tangani format seperti "30,010,446" atau "45.678" saat menjadi operand hitung
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw)) {
    return Number(raw.replace(/,/g, ""));
  }
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw)) {
    return Number(raw.replace(/\./g, "").replace(",", "."));
  }
  if (/^\d+,\d+$/.test(raw)) {
    return Number(raw.replace(",", "."));
  }
  return Number(raw);
}

function tokenize(expr) {
  const tokens = [];
  let lastIndex = 0;

  for (const match of expr.matchAll(TOKEN_RE)) {
    if (match.index !== lastIndex) {
      return null;
    }
    lastIndex = match.index + match[0].length;

    let tok = match[1];
    if (tok === "×") tok = "*";
    if (tok === "÷" || tok === ":") tok = "/";

    if (/^[0-9]+(?:[.,][0-9]+)?$/.test(tok)) {
      const val = normalizeNumericToken(tok);
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: "num", value: val, raw: tok });
    } else if (["+", "-", "*", "/", "**", "^", "(", ")"].includes(tok)) {
      tokens.push({ type: "op", value: tok });
    } else {
      return null;
    }
  }

  return lastIndex === expr.length ? tokens : null;
}

// Recursive descent parser aman (tanpa eval)
function evaluateTokens(tokens) {
  let pos = 0;

  function peek() {
    return tokens[pos];
  }

  function consume() {
    return tokens[pos++];
  }

  function parseExpression() {
    let left = parseTerm();
    while (peek() && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek() && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value;
      const right = parsePower();
      if (op === "/") {
        if (right === 0) throw new Error("DIVISION_BY_ZERO");
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek() && (peek().value === "^" || peek().value === "**")) {
      consume();
      const exp = parsePower(); // asosiatif kanan
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek() && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const val = parseUnary();
      return op === "-" ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error("UNEXPECTED_END");

    if (t.type === "num") {
      consume();
      return t.value;
    }

    if (t.value === "(") {
      consume();
      const val = parseExpression();
      const close = peek();
      if (!close || close.value !== ")") {
        throw new Error("MISSING_PAREN");
      }
      consume();
      return val;
    }

    throw new Error("UNEXPECTED_TOKEN");
  }

  const result = parseExpression();
  if (pos !== tokens.length || !Number.isFinite(result)) {
    throw new Error("INVALID_EXPRESSION");
  }
  return result;
}

export function formatIndonesianNumber(num) {
  if (!Number.isFinite(num)) return String(num);
  // Bulatkan noise floating-point kecil seperti 0.30000000000000004
  const clean = Number(Math.abs(num) < 1e15 ? Number(num.toPrecision(12)) : num);
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 10
  }).format(clean);
}

export function extractMathCalculations(text = "") {
  if (typeof text !== "string" || !text.trim()) return [];

  // Ambil kandidat potongan ekspresi matematika (minimal ada 1 operator & 2 angka)
  const candidatePattern =
    /(?:[0-9]+(?:[.,][0-9]+)?|\s|[+\-*/^×÷:()]|\*\*){3,}/g;

  const findings = [];
  const seen = new Set();

  for (const match of text.matchAll(candidatePattern)) {
    let candidate = match[0].trim();
    // Pangkas tanda baca akhir seperti "?", ".", ",", ")", atau kata sambung trailing
    candidate = candidate.replace(/[.,;!?]+$/g, "").trim();

    // Harus mengandung setidaknya satu operator aritmetika dan minimal dua angka
    const hasOperator = /[+\-*/^×÷:]|\*\*/.test(candidate);
    const numberMatches = candidate.match(/[0-9]+(?:[.,][0-9]+)?/g) || [];
    if (!hasOperator || numberMatches.length < 2) continue;

    // Jika ada "=" di akhir (misal "45678 × 657 ="), ambil bagian kiri saja
    if (candidate.includes("=")) {
      candidate = candidate.split("=")[0].trim();
    }

    const tokens = tokenize(candidate);
    if (!tokens) continue;

    try {
      const value = evaluateTokens(tokens);
      const key = `${candidate}=>${value}`;
      if (seen.has(key)) continue;
      seen.add(key);

      findings.push({
        expression: candidate,
        exactValue: value,
        formattedId: formatIndonesianNumber(value)
      });
    } catch {
      // Abaikan kandidat yang bukan ekspresi valid
    }
  }

  return findings;
}

export function buildVerifiedMathContext(userMessage = "") {
  const calculations = extractMathCalculations(userMessage);
  if (calculations.length === 0) return "";

  const lines = calculations.map(
    (item) => `- ${item.expression} = ${item.formattedId} (raw: ${item.exactValue})`
  );

  return [
    "VERIFIED DETERMINISTIC MATH RESULTS (COMPUTED BY CODE):",
    ...lines,
    "Rule: Use these exact computed numbers as ground truth for your final answer."
  ].join("\n");
}
