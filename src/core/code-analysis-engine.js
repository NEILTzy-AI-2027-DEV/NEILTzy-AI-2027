const DANGEROUS_PATTERNS = [
  { pattern: /\beval\s*\(/, name: "dynamic_eval", severity: "high", message: "Dynamic eval() can execute injected code." },
  { pattern: /\bnew\s+Function\s*\(/, name: "dynamic_function", severity: "high", message: "Function constructor dynamically compiles code." },
  { pattern: /\bchild_process\b|\bexecSync\s*\(|\bspawnSync\s*\(/, name: "process_execution", severity: "high", message: "Process execution requires strict isolation and input validation." },
  { pattern: /\binnerHTML\s*=/, name: "html_injection_sink", severity: "medium", message: "Review untrusted data reaching innerHTML." }
];

export function analyzeCodeSnippet(source = "") {
  if (typeof source !== "string" || !source.trim()) {
    return { status: "invalid_input", diagnostics: [], executable: false };
  }
  if (source.length > 50000) {
    return { status: "rejected", reason: "source_too_large", diagnostics: [], executable: false };
  }

  const diagnostics = [];
  const stack = [];
  const pairs = { ")": "(", "]": "[", "}": "{" };
  let quote = null, escaped = false, lineComment = false, blockComment = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i], next = source[i + 1];
    if (lineComment) { if (char === "\n") lineComment = false; continue; }
    if (blockComment) { if (char === "*" && next === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === "/" && next === "/") { lineComment = true; i++; continue; }
    if (char === "/" && next === "*") { blockComment = true; i++; continue; }
    if (char === "'" || char === '"' || char === "\`") { quote = char; continue; }
    if (["(", "[", "{"].includes(char)) stack.push({ char, index: i });
    else if (Object.hasOwn(pairs, char)) {
      const last = stack.pop();
      if (!last || last.char !== pairs[char]) {
        diagnostics.push({ rule: "unmatched_closing_delimiter", severity: "error", position: i });
      }
    }
  }
  for (const item of stack) diagnostics.push({ rule: "unclosed_delimiter", severity: "error", position: item.index });
  if (quote) diagnostics.push({ rule: "unterminated_string", severity: "error" });
  if (blockComment) diagnostics.push({ rule: "unterminated_comment", severity: "warning" });

  for (const item of DANGEROUS_PATTERNS) {
    if (item.pattern.test(source)) diagnostics.push({ rule: item.name, severity: item.severity, message: item.message });
  }
  return {
    status: diagnostics.some((item) => item.severity === "error") ? "issues_found" : "analysis_completed",
    diagnostics,
    executable: false,
    note: "Static heuristic analysis only. Source code was not executed or compiled."
  };
}
