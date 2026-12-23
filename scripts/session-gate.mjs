import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

execFileSync("npm", ["run", "check"], { stdio: "inherit" });

const targets = [
  "public/dashboard.js",
  "public/dashboard.css",
  "public/dashboard.html",
  "public/app.js",
  "src/api/auth.js",
].filter((f) => existsSync(f));

for (const file of targets) {
  const content = readFileSync(file, "utf8");
  if (/^(<<<<<<<|=======|>>>>>>>)/m.test(content)) {
    throw new Error(`Conflict marker found in ${file}`);
  }
}

const dashJs = readFileSync("public/dashboard.js", "utf8");
for (const act of ["session", "heartbeat", "logout"]) {
  if (!new RegExp(`action:\\s*["']${act}["']`).test(dashJs)) {
    throw new Error(`Missing auth action "${act}" in public/dashboard.js`);
  }
}
if (!/credentials:\s*["']same-origin["']/.test(dashJs)) {
  throw new Error('Missing credentials: "same-origin" in public/dashboard.js');
}
if (!/openLogoutModal/.test(dashJs) || !/Tinggal di dashboard/.test(dashJs) || !/\bKeluar\b/.test(dashJs)) {
  throw new Error("Missing logout modal or action labels in public/dashboard.js");
}

const dashCss = readFileSync("public/dashboard.css", "utf8");
if (!/\.nd-side\b[\s\S]*?(100dvh|overflow-y\s*:\s*auto)/i.test(dashCss)) {
  throw new Error("Missing .nd-side scroll rules in public/dashboard.css");
}

execFileSync("node", ["--test", "tests/logout.test.js", "tests/session-behavior.test.mjs"], {
  stdio: "inherit",
});
