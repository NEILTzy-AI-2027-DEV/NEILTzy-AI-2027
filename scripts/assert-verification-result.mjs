import { readFileSync } from "node:fs";
const status = readFileSync("verification-test-status.txt", "utf8").trim();
if (status !== "passed") {
  console.error("Verification tests did not pass; see the persisted NEILTzy Verification Ledger record.");
  process.exit(1);
}
console.log("Verification tests passed.");
