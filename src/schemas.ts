import { z } from "zod";

export const CategorySchema = z.enum([
  "theft",
  "accident",
  "damage",
  "medical",
  "general",
]);

export const UrgencySchema = z.enum(["low", "medium", "high"]);

export const RouteSchema = z.enum([
  "request_missing_info",
  "escalate_to_human",
  "approve_payout",
  "reject_claim",
]);

export const ClaimTriageInputSchema = z.object({
  claimText: z.string(),
  amount: z.number().nonnegative(),
  hasPoliceReport: z.boolean(),
  hasPhotos: z.boolean(),
  policyNumber: z.string(),
});

export const ModelOutputSchema = z.object({
  category: CategorySchema,
  urgency: UrgencySchema,
  missingInfo: z.array(z.string()),
  route: RouteSchema,
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1),
});

export const EvalCaseSchema = z.object({
  id: z.string().min(1),
  claimText: z.string(),
  amount: z.number().nonnegative(),
  hasPoliceReport: z.boolean(),
  hasPhotos: z.boolean(),
  policyNumber: z.string(),
  expectedCategory: CategorySchema,
  expectedUrgency: UrgencySchema,
  expectedRoute: RouteSchema,
  notes: z.string(),
});

export const EvalSetSchema = z.array(EvalCaseSchema).min(1);

export const EvalResultSchema = z.object({
  caseId: z.string(),
  passed: z.boolean(),
  expected: z.object({
    category: CategorySchema,
    urgency: UrgencySchema,
    route: RouteSchema,
  }),
  actual: ModelOutputSchema,
  failures: z.array(z.string()),
  notes: z.string(),
});

export const EvalReportSchema = z.object({
  title: z.string(),
  timestamp: z.string().datetime(),
  metrics: z.object({
    totalCases: z.number().int().nonnegative(),
    passedCases: z.number().int().nonnegative(),
    failedCases: z.number().int().nonnegative(),
    routeAccuracy: z.number().min(0).max(1),
    categoryAccuracy: z.number().min(0).max(1),
    urgencyAccuracy: z.number().min(0).max(1),
    averageConfidence: z.number().min(0).max(1),
  }),
  results: z.array(EvalResultSchema),
  failures: z.array(EvalResultSchema),
  recommendation: z.string(),
});
