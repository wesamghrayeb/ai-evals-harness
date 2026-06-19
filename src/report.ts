import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EvalReportSchema } from "./schemas.js";
import type { EvalReport } from "./types.js";

const REPORTS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "reports",
);

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function formatConfidence(value: number): string {
  return value.toFixed(2);
}

function buildMarkdownReport(report: EvalReport): string {
  const lines: string[] = [
    `# ${report.title}`,
    "",
    `**Generated:** ${report.timestamp}`,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| Total cases | ${report.metrics.totalCases} |`,
    `| Passed | ${report.metrics.passedCases} |`,
    `| Failed | ${report.metrics.failedCases} |`,
    `| Route accuracy | ${formatPercent(report.metrics.routeAccuracy)} |`,
    `| Category accuracy | ${formatPercent(report.metrics.categoryAccuracy)} |`,
    `| Urgency accuracy | ${formatPercent(report.metrics.urgencyAccuracy)} |`,
    `| Average confidence | ${formatConfidence(report.metrics.averageConfidence)} |`,
    "",
    "## Accuracy Metrics",
    "",
    `- **Route accuracy:** ${formatPercent(report.metrics.routeAccuracy)}`,
    `- **Category accuracy:** ${formatPercent(report.metrics.categoryAccuracy)}`,
    `- **Urgency accuracy:** ${formatPercent(report.metrics.urgencyAccuracy)}`,
    `- **Average confidence:** ${formatConfidence(report.metrics.averageConfidence)}`,
    "",
  ];

  if (report.failures.length === 0) {
    lines.push("## Failed Cases", "", "_No failures — all cases passed._", "");
  } else {
    lines.push("## Failed Cases", "");

    for (const failure of report.failures) {
      lines.push(`### ${failure.caseId}`, "");
      lines.push(`_${failure.notes}_`, "");
      lines.push("| Field | Expected | Actual |");
      lines.push("| --- | --- | --- |");
      lines.push(
        `| Category | ${failure.expected.category} | ${failure.actual.category} |`,
      );
      lines.push(
        `| Urgency | ${failure.expected.urgency} | ${failure.actual.urgency} |`,
      );
      lines.push(
        `| Route | ${failure.expected.route} | ${failure.actual.route} |`,
      );
      lines.push("");
      lines.push("**Failure details:**");
      for (const detail of failure.failures) {
        lines.push(`- ${detail}`);
      }
      lines.push("");
      lines.push(`**Model reason:** ${failure.actual.reason}`);
      lines.push("");
    }
  }

  lines.push("## Recommendation", "", report.recommendation, "");

  return lines.join("\n");
}

export function writeReports(report: EvalReport): {
  jsonPath: string;
  markdownPath: string;
} {
  const validated = EvalReportSchema.parse(report);

  mkdirSync(REPORTS_DIR, { recursive: true });

  const jsonPath = join(REPORTS_DIR, "latest-report.json");
  const markdownPath = join(REPORTS_DIR, "latest-report.md");

  writeFileSync(jsonPath, `${JSON.stringify(validated, null, 2)}\n`, "utf-8");
  writeFileSync(markdownPath, buildMarkdownReport(validated), "utf-8");

  return { jsonPath, markdownPath };
}

export function printConsoleSummary(report: EvalReport): void {
  const { metrics } = report;
  const status = metrics.failedCases === 0 ? "PASS" : "FAIL";

  console.log("");
  console.log("Claim Triage Eval Harness");
  console.log("=========================");
  console.log(`Status: ${status}`);
  console.log(`Cases:  ${metrics.passedCases}/${metrics.totalCases} passed`);
  console.log("");
  console.log("Accuracy");
  console.log(`  Route:    ${formatPercent(metrics.routeAccuracy)}`);
  console.log(`  Category: ${formatPercent(metrics.categoryAccuracy)}`);
  console.log(`  Urgency:  ${formatPercent(metrics.urgencyAccuracy)}`);
  console.log(`  Avg conf: ${formatConfidence(metrics.averageConfidence)}`);
  console.log("");

  if (report.failures.length > 0) {
    console.log("Failures");
    for (const failure of report.failures) {
      console.log(`  - ${failure.caseId}: ${failure.failures.join("; ")}`);
    }
    console.log("");
  }
}
