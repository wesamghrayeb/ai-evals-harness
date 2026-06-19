import type { z } from "zod";
import type {
  CategorySchema,
  ClaimTriageInputSchema,
  EvalCaseSchema,
  EvalReportSchema,
  EvalResultSchema,
  ModelOutputSchema,
  RouteSchema,
  UrgencySchema,
} from "./schemas.js";

export type Category = z.infer<typeof CategorySchema>;
export type Urgency = z.infer<typeof UrgencySchema>;
export type Route = z.infer<typeof RouteSchema>;
export type ClaimTriageInput = z.infer<typeof ClaimTriageInputSchema>;
export type ModelOutput = z.infer<typeof ModelOutputSchema>;
export type EvalCase = z.infer<typeof EvalCaseSchema>;
export type EvalResult = z.infer<typeof EvalResultSchema>;
export type EvalReport = z.infer<typeof EvalReportSchema>;
