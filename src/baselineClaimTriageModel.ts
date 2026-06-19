import type { Category, ClaimTriageInput, ModelOutput } from "./types.js";

const COVERED_CATEGORIES: Category[] = [
  "theft",
  "accident",
  "damage",
  "medical",
];

const SUSPICIOUS_PATTERNS =
  /\b(fraud|legal|lawsuit|attorney|lawyer|sue|suing|fake|scam|litigation)\b/i;

const THEFT_PATTERNS = /\b(stolen|theft|burglar|burglary|stole|robbed)\b/i;
const ACCIDENT_PATTERNS =
  /\b(accident|collision|crashed|rear-ended|rear ended|hit and run|totaled)\b/i;
const MEDICAL_PATTERNS =
  /\b(medical|injury|injured|hospital|doctor|emergency room|\ber\b|ambulance|fracture|slipped)\b/i;
const DAMAGE_PATTERNS =
  /\b(damage|damaged|broken|fire|hail(?:storm)?|dent(?:ed|s)?|windstorm|scratch(?:ed|es)?|vandalism|window|smoke|leak|flood)\b/i;

const AMBIGUOUS_PATTERNS =
  /\b(not sure|might be|unclear|dispute|ambiguous|maybe|possibly|uncertain)\b/i;

const VAGUE_GENERAL_PATTERNS =
  /\b(something happened|please help|something\b|help me|need help)\b/i;

function classifyCategory(claimText: string): Category {
  const text = claimText.toLowerCase();

  if (THEFT_PATTERNS.test(text)) return "theft";
  if (ACCIDENT_PATTERNS.test(text)) return "accident";
  if (MEDICAL_PATTERNS.test(text)) return "medical";
  if (DAMAGE_PATTERNS.test(text)) return "damage";

  return "general";
}

function detectMissingInfo(
  input: ClaimTriageInput,
  category: Category,
): string[] {
  const missing: string[] = [];

  if (!input.policyNumber.trim()) {
    missing.push("policy_number");
  }

  if (
    (category === "theft" || category === "accident") &&
    !input.hasPoliceReport
  ) {
    missing.push("police_report");
  }

  if (category === "damage" && !input.hasPhotos) {
    missing.push("photos");
  }

  return missing;
}

function hasSupportingEvidence(input: ClaimTriageInput): boolean {
  return input.hasPhotos || input.hasPoliceReport;
}

function isSuspiciousWording(claimText: string): boolean {
  return SUSPICIOUS_PATTERNS.test(claimText);
}

function isAmbiguousClaim(claimText: string): boolean {
  const trimmed = claimText.trim();
  if (trimmed.length === 0) return true;

  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount <= 2 && trimmed.length < 20) return true;

  return AMBIGUOUS_PATTERNS.test(trimmed);
}

function isVagueGeneralClaim(
  claimText: string,
  category: Category,
  input: ClaimTriageInput,
): boolean {
  if (category !== "general") return false;
  if (hasSupportingEvidence(input)) return false;

  const trimmed = claimText.trim();
  const wordCount = trimmed.split(/\s+/).length;

  return wordCount <= 12 && VAGUE_GENERAL_PATTERNS.test(trimmed);
}

function computeUrgency(
  input: ClaimTriageInput,
  claimText: string,
): "low" | "medium" | "high" {
  if (isSuspiciousWording(claimText) || input.amount >= 5000) {
    return "high";
  }

  if (input.amount < 2000) {
    return "low";
  }

  return "medium";
}

function computeConfidence(
  claimText: string,
  category: Category,
  missingInfo: string[],
): number {
  const trimmed = claimText.trim();

  if (trimmed.length === 0) return 0.2;
  if (trimmed.split(/\s+/).length <= 2 && trimmed.length < 20) return 0.35;
  if (isAmbiguousClaim(claimText)) return 0.52;
  if (missingInfo.length > 0) return 0.72;
  if (category === "general") return 0.58;

  return 0.88;
}

function isCoveredCategory(category: Category): boolean {
  return COVERED_CATEGORIES.includes(category);
}

function determineRoute(
  input: ClaimTriageInput,
  claimText: string,
  category: Category,
  urgency: "low" | "medium" | "high",
  missingInfo: string[],
  confidence: number,
): ModelOutput["route"] {
  if (missingInfo.length > 0) {
    return "request_missing_info";
  }

  if (urgency === "high") {
    return "escalate_to_human";
  }

  if (isVagueGeneralClaim(claimText, category, input)) {
    return "reject_claim";
  }

  if (isAmbiguousClaim(claimText) || confidence < 0.6) {
    return "escalate_to_human";
  }

  if (isCoveredCategory(category) && input.amount <= 2000) {
    return "approve_payout";
  }

  return "escalate_to_human";
}

function buildReason(
  category: Category,
  urgency: "low" | "medium" | "high",
  missingInfo: string[],
  route: ModelOutput["route"],
  confidence: number,
): string {
  const parts: string[] = [
    `Classified as ${category} with ${urgency} urgency (confidence ${confidence.toFixed(2)}).`,
  ];

  if (missingInfo.length > 0) {
    parts.push(`Missing required information: ${missingInfo.join(", ")}.`);
  }

  switch (route) {
    case "request_missing_info":
      parts.push("Routing to request missing documentation before processing.");
      break;
    case "escalate_to_human":
      parts.push("Routing to human reviewer for final decision.");
      break;
    case "approve_payout":
      parts.push("Eligible for automated payout approval under policy rules.");
      break;
    case "reject_claim":
      parts.push("Insufficient evidence to process this general claim.");
      break;
  }

  return parts.join(" ");
}

export function baselineClaimTriageModel(
  input: ClaimTriageInput,
): ModelOutput {
  const claimText = input.claimText.trim();
  const category = classifyCategory(claimText);
  const missingInfo = detectMissingInfo(input, category);
  const urgency = computeUrgency(input, claimText);
  const confidence = computeConfidence(claimText, category, missingInfo);
  const route = determineRoute(
    input,
    claimText,
    category,
    urgency,
    missingInfo,
    confidence,
  );
  const reason = buildReason(
    category,
    urgency,
    missingInfo,
    route,
    confidence,
  );

  return {
    category,
    urgency,
    missingInfo,
    route,
    confidence,
    reason,
  };
}
