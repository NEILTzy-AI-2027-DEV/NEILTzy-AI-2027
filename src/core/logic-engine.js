const TOKEN_RE = /\s*([A-Za-z_][A-Za-z0-9_.-]*|\(|\)|&&|\|\||!|\bAND\b|\bOR\b|\bNOT\b)\s*/gy;

export function evaluateBooleanLogic({ expression = "", facts = [] } = {}) {
  if (typeof expression !== "string" || !expression.trim() ||
      !Array.isArray(facts) || facts.some((fact) => typeof fact !== "string")) {
    return { status: "invalid_input", value: null, missingFacts: [] };
  }

  const tokens = [];
  let cursor = 0;
  while (cursor < expression.length) {
    TOKEN_RE.lastIndex = cursor;
    const match = TOKEN_RE.exec(expression);
    if (!match) return { status: "invalid_expression", value: null, missingFacts: [] };
    tokens.push(match[1]);
    cursor = TOKEN_RE.lastIndex;
  }

  const factSet = new Set(facts);
  const missingFacts = [...new Set(tokens.filter((token) =>
    /^[A-Za-z_]/.test(token) && !["AND", "OR", "NOT"].includes(token.toUpperCase()) && !factSet.has(token)
  ))];
  let index = 0;

  function parsePrimary() {
    const token = tokens[index++];
    if (!token) throw new Error("Unexpected end");
    if (token === "(") {
      const value = parseOr();
      if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis");
      return value;
    }
    if (token === ")") throw new Error("Unexpected closing parenthesis");
    if (/^[A-Za-z_]/.test(token) && !["AND", "OR", "NOT"].includes(token.toUpperCase())) {
      return factSet.has(token);
    }
    throw new Error("Expected a fact or parenthesis");
  }

  function parseNot() {
    const token = tokens[index];
    if (token && ["!", "NOT"].includes(token.toUpperCase())) {
      index++;
      return !parseNot();
    }
    return parsePrimary();
  }

  function parseAnd() {
    let value = parseNot();
    while (tokens[index] && ["AND", "&&"].includes(tokens[index].toUpperCase())) {
      index++;
      const right = parseNot();
      value = value && right;
    }
    return value;
  }

  function parseOr() {
    let value = parseAnd();
    while (tokens[index] && ["OR", "||"].includes(tokens[index].toUpperCase())) {
      index++;
      const right = parseAnd();
      value = value || right;
    }
    return value;
  }

  try {
    const value = parseOr();
    if (index !== tokens.length) throw new Error("Unexpected trailing token");
    return {
      status: missingFacts.length ? "evaluated_with_missing_facts" : "evaluated",
      value,
      missingFacts,
      precedence: "NOT > AND > OR"
    };
  } catch {
    return { status: "invalid_expression", value: null, missingFacts };
  }
}

export function inferForwardRules({ facts = [], rules = [], maxPasses = 20 } = {}) {
  if (!Array.isArray(facts) || !Array.isArray(rules) || !Number.isInteger(maxPasses) ||
      maxPasses < 1 || maxPasses > 100) {
    return { status: "invalid_input", facts: [], inferred: [], passes: 0 };
  }
  const known = new Set(facts.filter((fact) => typeof fact === "string"));
  const inferred = [];
  let passes = 0;
  let changed = true;

  while (changed && passes < maxPasses) {
    changed = false;
    passes++;
    for (const rule of rules) {
      if (!rule || typeof rule.if !== "string" || typeof rule.then !== "string") continue;
      const result = evaluateBooleanLogic({ expression: rule.if, facts: [...known] });
      if (result.status === "evaluated" && result.value && !known.has(rule.then)) {
        known.add(rule.then);
        inferred.push({ fact: rule.then, from: rule.if, pass: passes });
        changed = true;
      }
    }
  }

  return {
    status: changed ? "pass_limit_reached" : "completed",
    facts: [...known],
    inferred,
    passes
  };
}
