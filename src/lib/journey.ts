import { OUTCOME_LABELS } from "@/engine/explain";
import { formatMonths } from "@/engine/format";
import { assessState } from "@/lib/assessment";
import { formatRupees, parseWholeNumber } from "@/lib/money";
import { riskLevelLabel, scoreRisk } from "@/lib/risk";
import { REVIEW_LIMIT } from "@/lib/storage";
import { goalFromDraft } from "@/lib/validation";
import type { Assessment } from "@/engine/types";
import type { LearningCardId } from "@/data/learningCards";
import type { AppState, JourneyStage, MonthlyReview } from "@/types";

export const CONFIDENCE_DROP_MESSAGE =
  "Understanding more risk can sometimes reduce confidence. That can still be useful.";

export const STAGES: { id: JourneyStage; label: string; href: string }[] = [
  { id: "understand", label: "Understand", href: "/understand" },
  { id: "plan", label: "Plan", href: "/plan" },
  { id: "simulate", label: "Simulate", href: "/simulate" },
  { id: "protect", label: "Protect", href: "/protect" },
  { id: "decide", label: "Decide", href: "/decide" },
  { id: "progress", label: "Progress", href: "/progress" },
];

/** A stage is done only from a saved fact, never just by opening the Progress page. */
export function stageStatus(state: AppState): Record<JourneyStage, boolean> {
  const complete = assessState(state) !== null;
  return {
    understand: complete,
    plan: complete && state.visited.plan,
    simulate: complete && state.visited.simulate,
    protect: complete && state.visited.protect,
    decide: complete && state.visited.decide,
    progress: state.reviews.length > 0,
  };
}

export function confidenceNote(before: number | null, now: number | null): string | null {
  if (before === null || now === null || now >= before) return null;
  return CONFIDENCE_DROP_MESSAGE;
}

export function firewallSignalSummary(id: string): string {
  if (id.startsWith("concentration-")) return "A large share is in one option";
  if (id.startsWith("non-diversified-")) return "A non-diversified example has a large share";
  if (id === "risk-mismatch") return "Higher-volatility option with a Low comfort level";
  if (id === "horizon-mismatch") return "Higher-volatility option with a short goal horizon";
  if (id === "buffer-mismatch") return "Thin cash buffer with a higher-volatility share";
  if (id === "not-ready") return "Your assessment said not to invest yet";
  if (id === "above-affordable") return "More than your monthly room supports";
  return "A pause was recorded";
}

export function summarizeFirewallSignals(ids: string[]): string[] {
  return [...new Set(ids.map(firewallSignalSummary))];
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const [year, value] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(
    new Date(year, value - 1, 1),
  );
}

export function reviewFrom(assessment: Assessment, month: string, goalSaved: string): MonthlyReview {
  return {
    month,
    outcome: assessment.outcome,
    netCashFlow: assessment.metrics.netCashFlow,
    emergencySavings: assessment.metrics.emergencySavings,
    emergencyTarget: assessment.metrics.emergencyTarget,
    coverageMonths: assessment.metrics.coverageMonths,
    investable: assessment.allocation.investable,
    goalSaved: parseWholeNumber(goalSaved),
  };
}

/** One review per month; recording again replaces it. */
export function upsertReview(reviews: MonthlyReview[], review: MonthlyReview): MonthlyReview[] {
  return [...reviews.filter((item) => item.month !== review.month), review]
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-REVIEW_LIMIT);
}

export function whatYouLearned(state: AppState): string {
  const assessed = assessState(state);
  if (!assessed) return "Your numbers are not complete yet, so there is no summary.";
  const { metrics, outcome, allocation } = assessed.assessment;
  const parts = [
    `${OUTCOME_LABELS[outcome]}.`,
    metrics.netCashFlow < 0
      ? `You are ${formatRupees(-metrics.netCashFlow)} short each month.`
      : `${formatRupees(metrics.netCashFlow)} is left over each month, and ${formatRupees(allocation.investable)} of it is free to invest.`,
    metrics.coverageMonths === null
      ? "Your emergency cover could not be measured."
      : `Your emergency savings cover ${formatMonths(metrics.coverageMonths)} against a target of ${formatMonths(metrics.targetMonths)}.`,
  ];
  const profile = scoreRisk(state.riskAnswers);
  if (profile) parts.push(`Your comfort with ups and downs is ${riskLevelLabel(profile.level)}.`);
  const saved = state.savedSimulation;
  if (saved) {
    const count = saved.firewallSignalIds.length;
    parts.push(
      count === 0
        ? "No major mismatch was recorded for your practice choice."
        : `${count} ${count === 1 ? "pause was" : "pauses were"} recorded for your practice choice.`,
    );
  }
  return parts.join(" ");
}

export function whyLearningMattered(card: LearningCardId, state: AppState): string {
  const assessed = assessState(state);
  if (!assessed) return "Finish your numbers to see how this applies to you.";
  const { metrics, allocation, outcome } = assessed.assessment;
  if (card === "surplus") {
    return `You have ${formatRupees(Math.max(metrics.netCashFlow, 0))} left over and ${formatRupees(allocation.investable)} free to invest.`;
  }
  if (card === "capacity") {
    const profile = scoreRisk(state.riskAnswers);
    const comfort = profile ? `Your comfort is ${riskLevelLabel(profile.level)}.` : "You have not answered the comfort questions.";
    return `${comfort} Your capacity comes from your numbers: ${OUTCOME_LABELS[outcome].toLowerCase()}.`;
  }
  if (card === "buffer") {
    return metrics.coverageMonths === null
      ? "Your essential costs are ₹0, so cover could not be measured."
      : `Your cover is ${formatMonths(metrics.coverageMonths)}, against a target of ${formatMonths(metrics.targetMonths)}.`;
  }
  const goal = goalFromDraft(state.goal);
  if (card === "horizon") {
    if (!goal) return "No goal is saved.";
    return goal.horizon === "under-1-year"
      ? "Your goal is within a year, so that money should stay out of market-linked options."
      : "Your goal is more than a year away.";
  }
  const saved = state.savedSimulation;
  if (!saved) return "No practice choice is saved yet.";
  return saved.firewallSignalIds.some((id) => id.startsWith("non-diversified-") || id.startsWith("concentration-"))
    ? "Your practice choice leaned heavily on one option."
    : "Your practice choice raised no concentration pause.";
}
