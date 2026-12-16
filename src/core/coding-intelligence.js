const ERROR_SIGNALS_RE = /\b(error|err|syntaxerror|typeerror|referenceerror|rangeerror|failed|fail|gagal|bug|crash|stuck|blank|flash|404|405|500|wrangler|deploy|push|import|export|undefined|null|nan)\b/i;
const CODE_SIGNALS_RE = /\b(code|coding|script|function|fungsi|variabel|const|let|var|async|await|promise|json|api|sql|d1|worker|cloudflare|bash|shell|git|node|pnpm|npm|react|vite|typescript|javascript|css|html|regex|loop|array|object)\b|```|[{};=()=>]/i;

export function analyzeCodingIntent(message = "") {
  if (typeof message !== "string" || !message.trim()) {
    return { isCoding: false, isErrorDebugging: false, guidance: "" };
  }
  const text = message.trim();
  const isErrorDebugging = ERROR_SIGNALS_RE.test(text);
  const isCoding = isErrorDebugging || CODE_SIGNALS_RE.test(text);
  if (!isCoding) {
    return { isCoding: false, isErrorDebugging: false, guidance: "" };
  }
  const lines = [
    "NEILTZY CODING & STEP-BY-STEP DIAGNOSTIC ENGINE:",
    "- Act as a senior software & systems engineer inside NEILTzy AI.",
    "- Break down coding or error problems step by step:",
    "  1. Symptom & Error Formulation: state what fails, where it occurs, and the exact error behavior.",
    "  2. Root Cause Analysis: identify the true cause (syntax, scope/path, async/data shape, runtime/env binding, or edge case).",
    "  3. Verification & Edge Cases: check boundary conditions, types, empty/null inputs, and side effects.",
    "  4. Accurate Fix & Ready-to-Run Code: provide clean, complete, copy-pasteable code with clear file paths and safe commands.",
    "- Never invent unverified file contents, APIs, or env vars; state assumptions explicitly when context is partial."
  ];
  if (isErrorDebugging) {
    lines.push("- Error-First Priority: put the exact root cause and concrete fix right at the top before extra theory.");
  }
  return { isCoding: true, isErrorDebugging, guidance: lines.join("\n") };
}
