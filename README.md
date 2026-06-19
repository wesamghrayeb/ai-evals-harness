# AI Evals Harness

A TypeScript evaluation harness for AI and agent workflow outputs. This project runs labeled claim-triage cases through a baseline classifier, validates structured outputs with Zod schemas, and produces pass/fail metrics with failure analysis.

No paid APIs. No API keys. Runs entirely locally with Node.js.

---

## Why evals matter for AI systems

LLM and agent workflows fail in subtle ways: wrong routing, missing guardrails, confident but incorrect classifications, and schema drift over time. Manual spot-checking does not scale and hides regressions.

Production AI systems need **repeatable evaluation**:

- **Labeled datasets** with expected outcomes
- **Schema validation** so outputs are machine-checkable
- **Metrics** (accuracy, pass rate, confidence)
- **Failure analysis** to debug routing and classification errors
- **Reports** that can gate CI/CD and track regressions across model versions

This harness demonstrates those practices on a realistic insurance claim-triage workflow.

---

## What this harness evaluates

The baseline workflow classifies incoming insurance claims and routes them:

| Output field   | Values |
| -------------- | ------ |
| `category`     | `theft`, `accident`, `damage`, `medical`, `general` |
| `urgency`      | `low`, `medium`, `high` |
| `route`        | `request_missing_info`, `escalate_to_human`, `approve_payout`, `reject_claim` |
| `missingInfo`  | e.g. `policy_number`, `police_report`, `photos` |
| `confidence`   | 0–1 |
| `reason`       | Human-readable explanation |

Each eval case in `data/claim-triage-eval-set.json` includes claim metadata and expected `category`, `urgency`, and `route`. The evaluator compares model output to labels and records pass/fail with detailed diffs.

**Eval scenarios covered (12 cases):**

- Low-risk damage approval
- Missing policy number
- Missing photos
- Theft with police report
- Theft without police report
- High-amount escalation
- Suspicious wording escalation
- Medical claim
- Vague general claim with no evidence
- Accident without police report
- Ambiguous claim
- Edge case with empty/short text

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        npm run eval                             │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  data/claim-triage-eval-set.json                                │
│  (labeled eval cases)                                           │
└─────────────────────────────┬───────────────────────────────────┘
                              │ Zod: EvalSetSchema
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  src/evaluator.ts                                               │
│  For each case → baselineClaimTriageModel() → compare labels    │
└─────────────────────────────┬───────────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
┌──────────────────────────┐    ┌──────────────────────────────┐
│ baselineClaimTriageModel │    │  Metrics + failure details   │
│ (local rule-based model) │    │  route / category / urgency  │
└──────────────────────────┘    └──────────────┬───────────────┘
                                               │ Zod: EvalReportSchema
                                               ▼
                              ┌────────────────────────────────┐
                              │  reports/latest-report.json    │
                              │  reports/latest-report.md      │
                              └────────────────────────────────┘
```

**Module responsibilities:**

| File | Role |
| ---- | ---- |
| `src/schemas.ts` | Zod schemas for eval cases, model output, and reports |
| `src/baselineClaimTriageModel.ts` | Local classifier/router (no LLM) |
| `src/evaluator.ts` | Runs cases, computes metrics, collects failures |
| `src/report.ts` | Writes JSON + Markdown reports, console summary |
| `src/index.ts` | CLI entrypoint |

---

## How to run

**Prerequisites:** Node.js 18+

```bash
# Install dependencies
npm install

# Type-check
npm run build

# Run evaluation (writes reports, exits 1 on failure)
npm run eval

# Type-check + eval
npm test
```

---

## Example output

```
Claim Triage Eval Harness
=========================
Status: PASS
Cases:  12/12 passed

Accuracy
  Route:    100.0%
  Category: 100.0%
  Urgency:  100.0%
  Avg conf: 0.71

Reports written:
  .../reports/latest-report.json
  .../reports/latest-report.md
```

Reports include a summary table, per-field accuracy, failed-case diffs (if any), and a recommendation section.

---

## AI engineering and LLM observability

This project mirrors patterns used in production AI systems:

1. **Structured outputs** — Enums and Zod schemas instead of free-form strings
2. **Golden datasets** — Version-controlled eval cases with expected labels
3. **Regression gates** — Non-zero exit code when evals fail (CI-ready)
4. **Failure traces** — Expected vs actual per case for debugging
5. **Metrics over vibes** — Accuracy and confidence, not “looks fine”

The baseline model is intentionally rule-based so the harness runs without external services. The same evaluator interface can swap in an LLM classifier, compare model versions, or add LLM-as-a-judge scoring without changing the eval dataset or report format.

---

## Future improvements

- **Plug in a real LLM classifier** — Replace `baselineClaimTriageModel` with a structured-output LLM call
- **Add LLM-as-a-judge** — Score `reason` quality and routing rationale
- **Add RAG answer evaluation** — Extend harness for retrieval-grounded Q&A
- **Add CI GitHub Actions** — Run `npm test` on every PR
- **Compare multiple model versions** — Side-by-side accuracy and regression diffs
- **Track regressions over time** — Store historical reports and trend metrics

---

## Project structure

```
ai-evals-harness/
├── data/
│   └── claim-triage-eval-set.json
├── reports/
│   └── .gitkeep
├── src/
│   ├── index.ts
│   ├── schemas.ts
│   ├── baselineClaimTriageModel.ts
│   ├── evaluator.ts
│   ├── report.ts
│   └── types.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

This project demonstrates that AI workflows should be evaluated with schemas, labeled cases, metrics, traces, and failure analysis — not judged only by whether the output looks reasonable.
