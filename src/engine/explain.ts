/** Turns calculation outputs into the structured explanation. No free-form or generated text. */
import { monthsToReach } from "@/engine/calculations";
import { DEBT_KIND_LABELS } from "@/engine/config";
import { formatMonths, percent, rupees } from "@/engine/format";
import type {
  Allocation,
  Assumptions,
  Explanation,
  Factor,
  FinancialProfile,
  Metrics,
  NextStep,
  Outcome,
} from "@/engine/types";

export const OUTCOME_LABELS: Record<Outcome, string> = {
  "not-ready": "Not ready yet",
  "build-foundation": "Build your foundation",
  "ready-to-explore": "Ready to explore",
};

const HEADLINES: Record<Outcome, string> = {
  "not-ready": "Your finances need attention before you invest",
  "build-foundation": "Build your foundation before you invest",
  "ready-to-explore": "Your basics are in place to explore investing",
};

export const LIMITATIONS = [
  "It uses only what you typed. Nothing is checked against a bank, a credit bureau or a statement.",
  "It does not assess insurance, tax, dependants, credit score or job security.",
  "It is educational guidance, not personalised investment advice, and not from a SEBI-registered investment adviser.",
  "A readiness result does not predict how any investment will perform.",
];

interface Input {
  profile: FinancialProfile;
  metrics: Metrics;
  factors: Factor[];
  outcome: Outcome;
  allocation: Allocation;
  assumptions: Assumptions;
}

function summaryFor({ metrics, factors, outcome, allocation }: Input): string {
  if (outcome === "ready-to-explore") {
    if (allocation.investable > 0) {
      return `Your emergency fund meets its target and ${rupees(metrics.netCashFlow)} is left over each month. Up to ${rupees(allocation.investable)} a month of new investing fits inside that.`;
    }
    return `Your emergency fund meets its target. Your existing ${rupees(metrics.monthlyInvesting)} a month of investing already uses the room your cash flow supports.`;
  }
  const status = outcome === "not-ready" ? "blocker" : "gap";
  const lead = factors.filter((factor) => factor.status === status);
  const rest = lead.length - 1;
  const also = rest > 0 ? ` There ${rest === 1 ? "is" : "are"} ${rest} more thing${rest === 1 ? "" : "s"} to deal with below.` : "";
  const why = lead[0] ? `${lead[0].title}: ${lead[0].observed}` : "";
  return `${why}${also} Putting money into investments is not suggested yet.`;
}

function timeText(gap: number, monthly: number): string {
  const months = monthsToReach(gap, monthly);
  if (months === null) return "Nothing is free to add yet, so there is no time estimate.";
  return `At ${rupees(monthly)} a month that takes about ${months} ${months === 1 ? "month" : "months"}.`;
}

function stepsFor(input: Input): NextStep[] {
  const { metrics, factors, outcome, allocation, assumptions } = input;
  const has = (id: string, ...statuses: Factor["status"][]) =>
    factors.some((factor) => factor.id === id && statuses.includes(factor.status));
  const bucket = (id: string) => allocation.buckets.find((item) => item.id === id)?.amount ?? 0;
  const steps: NextStep[] = [];

  if (has("income", "blocker")) {
    steps.push({
      id: "find-income",
      title: "Put a regular income first",
      detail: `Hold off on investing. Keep spending as low as you can and protect the ${rupees(metrics.liquidSavings)} you have saved.`,
    });
  } else if (has("cashflow", "blocker")) {
    const gap = -metrics.netCashFlow;
    const other = metrics.discretionaryExpenses;
    let detail: string;
    if (gap > 0 && other >= gap) {
      detail = `Trimming at least ${rupees(gap)} from your ${rupees(other)} of other spending closes the gap.`;
    } else if (gap > 0) {
      detail = `Other spending (${rupees(other)}) cannot close a ${rupees(gap)} gap on its own. Look at essential costs, repayments or ways to earn more.`;
    } else if (other > 0) {
      detail = `Find some room inside your ${rupees(other)} of other spending so that something can be saved each month.`;
    } else {
      detail = "Look at essential costs, repayments or ways to earn more, so that something can be saved each month.";
    }
    steps.push({ id: "close-gap", title: "Close the monthly gap", detail });
  }

  if (has("upcoming", "blocker")) {
    steps.push({
      id: "fund-upcoming",
      title: "Make a plan for the coming expense",
      detail: `It needs ${rupees(metrics.monthlySetAside)} a month. Check whether the amount or date can change, or what else can be reduced.`,
    });
  }

  if (has("high-interest-debt", "blocker")) {
    const extra = bucket("high-interest-debt");
    const balanceKnown = metrics.highInterestDebts.every((debt) => debt.outstanding !== null);
    const balance = metrics.highInterestDebts.reduce((sum, debt) => sum + (debt.outstanding ?? 0), 0);
    const spare = metrics.emergencySavings - metrics.emergencyTarget;
    let detail: string;
    if (balanceKnown && balance > 0 && spare >= balance) {
      detail = `You hold ${rupees(spare)} above your emergency target, enough to clear the ${rupees(balance)} balance. Check for prepayment charges first.`;
    } else if (extra > 0) {
      detail = `Put up to ${rupees(extra)} a month towards it on top of the usual payment. Check for prepayment charges first.`;
    } else {
      detail = "Keep paying at least the required amount. Once the items above allow, send spare cash here.";
    }
    steps.push({ id: "repay-high-interest", title: "Pay down the high-interest debt", detail });
  }

  if (has("debt-burden", "blocker")) {
    const ceiling = Math.floor(metrics.planningIncome * assumptions.debtBurdenLimit);
    steps.push({
      id: "reduce-repayments",
      title: "Bring repayments down",
      detail: `Aim for under ${rupees(ceiling)} a month, ${rupees(metrics.debtPayments - ceiling)} less than now. Avoid new EMIs, and speak to the lender before missing a payment.`,
    });
  }

  if (has("emergency", "blocker", "gap")) {
    if (metrics.coverageMonths === null) {
      steps.push({
        id: "enter-costs",
        title: "Work out what a month would cost you",
        detail: "Enter what you would need for a month if you had to pay your own way, then check again.",
      });
    } else if (has("emergency", "blocker")) {
      const target = Math.min(
        metrics.emergencyTarget,
        Math.round(metrics.essentialMonthlyCost * assumptions.starterCoverMonths),
      );
      const gap = target - metrics.emergencySavings;
      steps.push({
        id: "starter-buffer",
        title: `Save ${rupees(gap)} to reach ${formatMonths(assumptions.starterCoverMonths)} of costs`,
        detail: timeText(gap, bucket("starter-buffer") > 0 ? metrics.allocatableCash : 0),
      });
    } else {
      const waitingOnDebt = allocation.emergencyContribution === 0 && bucket("high-interest-debt") > 0;
      const timing = waitingOnDebt
        ? "Add to it once the high-interest debt is cleared."
        : timeText(metrics.emergencyGap, allocation.emergencyContribution > 0 ? metrics.allocatableCash : 0);
      steps.push({
        id: "emergency-fund",
        title: `Build your emergency fund to ${rupees(metrics.emergencyTarget)}`,
        detail: `${rupees(metrics.emergencyGap)} to go. ${timing}`,
      });
    }
  }

  if (has("overcommitted", "gap")) {
    steps.push({
      id: "fit-commitments",
      title: "Fit your commitments inside your cash flow",
      detail: `Lower SIPs or other commitments by at least ${rupees(metrics.commitmentShortfall)} a month until the basics are in place.`,
    });
  }
  if (has("little-room", "gap")) {
    steps.push({
      id: "make-room",
      title: "Create a little more monthly room",
      detail: `Aim for at least ${rupees(assumptions.minimumExploreAmount)} a month free after set-asides and the safety margin.`,
    });
  }

  if (outcome === "ready-to-explore") {
    steps.push(
      {
        id: "keep-buffer-separate",
        title: "Keep the emergency fund where it is",
        detail: `${rupees(metrics.emergencyTarget)} stays in savings you can reach within days. It is not investment money.`,
      },
      {
        id: "match-horizon",
        title: "Decide what the money is for",
        detail: "Money needed within a year should stay out of market-linked options. Longer goals can bear more movement.",
      },
      {
        id: "practise-first",
        title: "Practise with a fall before using real money",
        detail: "Try the hypothetical choice below and see a 10%, 20% and 30% drop in rupees.",
      },
    );
  }

  const top = steps.slice(0, 3);
  top.push({
    id: "review",
    title: "Check again when something changes",
    detail: "Update your numbers after a change in pay, spending, debt or savings, or once a month.",
  });
  return top;
}

function changesFor(input: Input): string[] {
  const { metrics, factors, outcome, assumptions } = input;
  if (outcome === "ready-to-explore") {
    const spare = metrics.emergencySavings - metrics.emergencyTarget;
    return [
      spare > 0
        ? `An unplanned cost above ${rupees(spare)} would take your emergency fund below its target.`
        : "Any spending from your emergency fund would take it below its target.",
      `A fall in monthly income of more than ${rupees(metrics.netCashFlow)} would leave you short each month.`,
      "Taking on high-interest debt, or a large expense due within a year.",
    ];
  }
  const changes: string[] = [];
  for (const factor of factors) {
    if (factor.status !== "blocker" && factor.status !== "gap") continue;
    if (factor.id === "income") changes.push("A regular income coming in.");
    if (factor.id === "cashflow") {
      changes.push(
        metrics.netCashFlow < 0
          ? `Spending less or earning more by over ${rupees(-metrics.netCashFlow)} a month.`
          : "Having any amount left over each month.",
      );
    }
    if (factor.id === "high-interest-debt") changes.push("Clearing the high-interest balance.");
    if (factor.id === "debt-burden") {
      changes.push(
        `Repayments below ${percent(assumptions.debtBurdenLimit)} of income, under ${rupees(Math.ceil(metrics.planningIncome * assumptions.debtBurdenLimit))} a month.`,
      );
    }
    if (factor.id === "emergency") {
      changes.push(
        metrics.coverageMonths === null
          ? "Entering a realistic monthly cost."
          : `Emergency savings of ${rupees(metrics.emergencyTarget)} or more (${rupees(metrics.emergencyGap)} more than now), or a lower target you consider enough.`,
      );
    }
    if (factor.id === "upcoming") changes.push("Funding, moving or reducing the coming expense.");
    if (factor.id === "overcommitted") {
      changes.push(`Reducing monthly commitments by ${rupees(metrics.commitmentShortfall)}.`);
    }
    if (factor.id === "little-room") {
      changes.push(`At least ${rupees(assumptions.minimumExploreAmount)} a month free after set-asides.`);
    }
  }
  return changes;
}

function assumptionsFor({ profile, metrics, assumptions }: Input): string[] {
  const lines: string[] = [];
  if (metrics.incomeAdjustment === "haircut") {
    lines.push(
      `You gave no lowest month, so income is planned at your average less ${percent(assumptions.variableIncomeHaircut)}.`,
    );
  } else if (metrics.incomeAdjustment === "lowest-month") {
    lines.push("Income is planned on your lowest recent month.");
  } else {
    lines.push("Income is planned on the monthly take-home you entered.");
  }
  lines.push(
    assumptions.countDebtPaymentsAsEssential && metrics.debtPayments > 0
      ? `Emergency coverage divides emergency savings by ${rupees(metrics.essentialMonthlyCost)}: essential expenses ${rupees(metrics.essentialExpenses)} plus repayments ${rupees(metrics.debtPayments)}.`
      : `Emergency coverage divides emergency savings by ${rupees(metrics.essentialMonthlyCost)} of essential monthly costs.`,
  );
  lines.push(
    assumptions.targetMonthsOverride === null
      ? `Emergency target of ${formatMonths(metrics.targetMonths)}, the default for ${profile.incomeStability} income.`
      : `Emergency target of ${formatMonths(metrics.targetMonths)}, chosen by you.`,
  );
  lines.push(`${percent(assumptions.safetyMarginRate)} of free cash is left unassigned as a safety margin.`);
  for (const debt of metrics.debts) {
    if (!debt.rateAssumed || (debt.monthlyPayment === 0 && (debt.outstanding ?? 0) === 0)) continue;
    lines.push(
      `No rate was entered for ${DEBT_KIND_LABELS[debt.kind].toLowerCase()}, so it is treated as ${debt.highInterest ? "high-interest" : "not high-interest"}.`,
    );
  }
  lines.push(
    `Expenses due within ${assumptions.protectionWindowMonths} months are protected. Later ones are not reserved yet.`,
  );
  if (metrics.investmentsValue > 0) {
    lines.push("Existing investments are not counted as emergency savings, because their value can fall.");
  }
  lines.push("No interest, returns or price rises are assumed.");
  return lines;
}

export function buildExplanation(input: Input): Explanation {
  const byStatus = (status: Factor["status"]) => input.factors.filter((factor) => factor.status === status);
  return {
    headline: HEADLINES[input.outcome],
    summary: summaryFor(input),
    reasons: [...byStatus("blocker"), ...byStatus("gap")],
    strengths: byStatus("ok"),
    cautions: byStatus("caution"),
    nextSteps: stepsFor(input),
    whatCouldChange: changesFor(input),
    assumptions: assumptionsFor(input),
    limitations: LIMITATIONS,
  };
}
