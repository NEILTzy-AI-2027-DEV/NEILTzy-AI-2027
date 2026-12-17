import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const startedAt = new Date().toISOString();
const startedMs = Date.now();
// JUnit is a built-in Node 22 test reporter and produces machine-readable XML.
const child = spawnSync(process.execPath, ["--test", "--test-reporter=junit"], {
  encoding: "utf8",
  env: process.env,
  maxBuffer: 20 * 1024 * 1024
});
const finishedAt = new Date().toISOString();
const xml = child.stdout || "";
const suiteTags = [...xml.matchAll(/<testsuite\b([^>]*)>/g)];
const readAttr = (attrs, name) => {
  const match = [...attrs.matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)]
    .find(entry => entry[1] === name);
  return match ? match[2] : null;
};
const sumAttr = (name) => suiteTags.reduce((sum, match) => sum + Number(readAttr(match[1], name) || 0), 0);
const rootMatch = xml.match(/<testsuites\b([^>]*)>/);
const rootAttrs = rootMatch?.[1] || "";
const hasJUnit = Boolean(rootMatch || suiteTags.length);
const testcaseCount = [...xml.matchAll(/<testcase(?:\s|>)/g)].length;
const totalAttribute = readAttr(rootAttrs, "tests");
const total = totalAttribute === null ? testcaseCount : Number(totalAttribute);
const failureAttribute = readAttr(rootAttrs, "failures");
const errorAttribute = readAttr(rootAttrs, "errors");
const skippedAttribute = readAttr(rootAttrs, "skipped");
const failed = failureAttribute === null && errorAttribute === null
  ? [...xml.matchAll(/<(?:failure|error)(?:\s|>)/g)].length
  : Number(failureAttribute || 0) + Number(errorAttribute || 0);
const skipped = skippedAttribute === null
  ? [...xml.matchAll(/<skipped(?:\s|>)/g)].length
  : Number(skippedAttribute);
const passed = Math.max(0, total - failed - skipped);
const parseError = !hasJUnit
  ? "Node test runner did not produce JUnit XML."
  : total <= 0
    ? "JUnit report contains zero test cases; refusing a false-positive pass."
    : null;
const status = child.error || parseError || child.status !== 0 || failed > 0 ? "failed" : "passed";
const durationSeconds = Number(readAttr(rootAttrs, "time") ?? sumAttr("time"));
const report = {
  format: "junit-xml",
  status,
  exitCode: child.status,
  signal: child.signal,
  counts: { total, passed, failed, skipped },
  durationMs: durationSeconds > 0 ? Math.round(durationSeconds * 1000) : Date.now() - startedMs,
  startedAt,
  finishedAt,
  junitXml: xml.slice(0, 180000),
  parseError,
  stderr: String(child.stderr || "").slice(0, 12000)
};

const runId = process.env.GITHUB_RUN_ID || "local";
const attempt = Number(process.env.GITHUB_RUN_ATTEMPT || 1);
const id = `gha-${runId}-${attempt}`;
const sqlString = (value) => "'" + String(value ?? "").replaceAll("'", "''") + "'";
const sqlNumber = (value) => String(Number.isFinite(Number(value)) ? Math.max(0, Math.trunc(Number(value))) : 0);
const values = [
  id, process.env.GITHUB_SHA || "local", process.env.GITHUB_REF_NAME || "local",
  process.env.GITHUB_WORKFLOW || "local-tests", runId, attempt,
  process.env.GITHUB_EVENT_NAME || "manual", status, total, passed, failed, skipped,
  report.durationMs, process.version, process.env.RUNNER_OS || "local",
  startedAt, finishedAt, JSON.stringify(report), new Date().toISOString()
];
const columns = [
  "id","commit_sha","branch","workflow_name","workflow_run_id","run_attempt",
  "event_name","status","total_tests","passed_tests","failed_tests","skipped_tests",
  "duration_ms","node_version","runner_os","started_at","finished_at","report_json","created_at"
];
const encoded = values.map((value, index) =>
  index === 5 || (index >= 8 && index <= 12) ? sqlNumber(value) : sqlString(value)
);
const sql = `INSERT OR REPLACE INTO verification_runs (${columns.join(", ")}) VALUES (${encoded.join(", ")});`;
writeFileSync("verification-ledger.sql", sql + "\n");
writeFileSync("verification-report.json", JSON.stringify(report, null, 2) + "\n");
writeFileSync("verification-test-status.txt", status + "\n");
console.log(JSON.stringify({ id, status, total, passed, failed, skipped, durationMs: report.durationMs }));
// Keep this step successful so the workflow can persist even failed test results.
// The next workflow step enforces the recorded result before deployment.
