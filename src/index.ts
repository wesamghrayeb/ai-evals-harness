import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runEvaluation } from "./evaluator.js";
import { printConsoleSummary, writeReports } from "./report.js";
import { EvalSetSchema } from "./schemas.js";

const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const EVAL_SET_PATH = join(ROOT_DIR, "data", "claim-triage-eval-set.json");

function loadEvalSet() {
  const raw = readFileSync(EVAL_SET_PATH, "utf-8");
  const parsed = JSON.parse(raw) as unknown;
  return EvalSetSchema.parse(parsed);
}

function main(): void {
  console.log("Loading eval dataset...");
  const cases = loadEvalSet();
  console.log(`Validated ${cases.length} eval cases.`);

  console.log("Running evaluation...");
  const report = runEvaluation(cases);

  printConsoleSummary(report);

  const { jsonPath, markdownPath } = writeReports(report);
  console.log(`Reports written:`);
  console.log(`  ${jsonPath}`);
  console.log(`  ${markdownPath}`);

  if (report.metrics.failedCases > 0) {
    process.exit(1);
  }

  process.exit(0);
}

main();
