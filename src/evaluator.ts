import { baselineClaimTriageModel } from "./baselineClaimTriageModel.js";
import { ModelOutputSchema } from "./schemas.js";
import type { EvalCase, EvalReport, EvalResult } from "./types.js";

function compareField<T extends string>(
  field: string,
  expected: T,
  actual: T,
): string | null {
  if (expected !== actual) {
    return `${field}: expected "${expected}", got "${actual}"`;
  }
  return null;
}

function evaluateCase(evalCase: EvalCase): EvalResult {
  const input = {
    claimText: evalCase.claimText,
    amount: evalCase.amount,
    hasPoliceReport: evalCase.hasPoliceReport,
    hasPhotos: evalCase.hasPhotos,
    policyNumber: evalCase.policyNumber,
  };

  const rawOutput = baselineClaimTriageModel(input);
  const actual = ModelOutputSchema.parse(rawOutput);

  const failures: string[] = [
    compareField("category", evalCase.expectedCategory, actual.category),
    compareField("urgency", evalCase.expectedUrgency, actual.urgency),
    compareField("route", evalCase.expectedRoute, actual.route),
  ].filter((failure): failure is string => failure !== null);

  return {
    caseId: evalCase.id,
    passed: failures.length === 0,
    expected: {
      category: evalCase.expectedCategory,
      urgency: evalCase.expectedUrgency,
      route: evalCase.expectedRoute,
    },
    actual,
    failures,
    notes: evalCase.notes,
  };
}

function computeAccuracy(values: boolean[]): number {
  if (values.length === 0) return 0;
  const correct = values.filter(Boolean).length;
  return correct / values.length;
}

export function runEvaluation(cases: EvalCase[]): EvalReport {
  const results = cases.map(evaluateCase);
  const failures = results.filter((result) => !result.passed);
  const passedCases = results.filter((result) => result.passed).length;

  const categoryCorrect = results.map(
    (result) => result.actual.category === result.expected.category,
  );
  const urgencyCorrect = results.map(
    (result) => result.actual.urgency === result.expected.urgency,
  );
  const routeCorrect = results.map(
    (result) => result.actual.route === result.expected.route,
  );

  const averageConfidence =
    results.reduce((sum, result) => sum + result.actual.confidence, 0) /
    results.length;

  const recommendation =
    failures.length === 0
      ? "All eval cases passed. The baseline classifier meets current routing expectations. Consider adding adversarial cases and LLM-based classifiers before production."
      : `${failures.length} case(s) failed. Review failure details, update the baseline rules or expected labels, and re-run the harness before deploying workflow changes.`;

  return {
    title: "Claim Triage Evaluation Report",
    timestamp: new Date().toISOString(),
    metrics: {
      totalCases: results.length,
      passedCases,
      failedCases: failures.length,
      routeAccuracy: computeAccuracy(routeCorrect),
      categoryAccuracy: computeAccuracy(categoryCorrect),
      urgencyAccuracy: computeAccuracy(urgencyCorrect),
      averageConfidence,
    },
    results,
    failures,
    recommendation,
  };
}
