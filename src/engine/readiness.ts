import { calculateMetrics } from "@/engine/calculations";
import { DEBT_KIND_LABELS, DEFAULT_ASSUMPTIONS, checkAssumptions } from "@/engine/config";
import { buildExplanation } from "@/engine/explain";
import { formatMonths, percent, rupees } from "@/engine/format";
import type {
  Allocation,
  Assessment,
  Assumptions,
  Bucket,
  Factor,
  FinancialProfile,
  Metrics,
  Outcome,
} from "@/engine/types";

export function starterTarget(metrics: Metrics, assumptions: Assumptions): number {
  return Math.min(
    metrics.emergencyTarget,
    Math.round(metrics.essentialMonthlyCost * assumptions.starterCoverMonths),
  );
}

function incomeFactor(metrics: Metrics, stability: FinancialProfile["incomeStability"], assumptions: Assumptions): Factor {
  const base = { id: "income", area: "income" as const };
  if (metrics.planningIncome <= 0) {
    return {
      ...base,
      status: "blocker",
      title: "No income to plan with",
      observed: "The monthly income used for planning is ₹0.",
      rule: "Investing is not suggested without money coming in.",
    };
  }
  if (stability === "variable") {
    const how =
      metrics.incomeAdjustment === "lowest-month"
        ? "your lowest recent month"
        : `your average reduced by ${percent(assumptions.variableIncomeHaircut)}`;
    return {
      ...base,
      status: "caution",
      title: "Income varies month to month",
      observed: `Planned on ${rupees(metrics.planningIncome)} (${how}) rather than the ${rupees(metrics.typicalIncome)} average.`,
      rule: "Variable income is planned on a lean month.",
    };
  }
  if (stability === "temporary") {
    return {
      ...base,
      status: "caution",
      title: "Income has an end date",
      observed: `${rupees(metrics.planningIncome)} a month while it lasts.`,
      rule: "A temporary income gets a longer emergency target.",
    };
  }
  return {
    ...base,
    status: "ok",
    title: "Steady income",
    observed: `${rupees(metrics.planningIncome)} a month.`,
    rule: "Steady income is used as entered.",
  };
}

function cashFlowFactor(metrics: Metrics): Factor {
  const base = { id: "cashflow", area: "cashflow" as const, rule: "Money must be left over each month before any is put at risk." };
  if (metrics.netCashFlow < 0) {
    return {
      ...base,
      status: "blocker",
      title: "Spending is higher than income",
      observed: `${rupees(metrics.totalOutflow)} goes out and ${rupees(metrics.planningIncome)} comes in: a gap of ${rupees(-metrics.netCashFlow)} a month.`,
    };
  }
  if (metrics.netCashFlow === 0) {
    return {
      ...base,
      status: "blocker",
      title: "Nothing is left over each month",
      observed: `${rupees(metrics.totalOutflow)} goes out, which uses all of ${rupees(metrics.planningIncome)}.`,
    };
  }
  return {
    ...base,
    status: "ok",
    title: "Money is left over each month",
    observed: `${rupees(metrics.netCashFlow)} after essentials, other spending and repayments.`,
  };
}

function debtFactors(metrics: Metrics, assumptions: Assumptions): Factor[] {
  const factors: Factor[] = [];
  const area = "debt" as const;
  if (metrics.highInterestDebts.length > 0) {
    const names = metrics.highInterestDebts.map((debt) => {
      const rate = debt.annualRate === null ? "rate not entered" : `${debt.annualRate}% a year`;
      return `${DEBT_KIND_LABELS[debt.kind]} (${rate})`;
    });
    const interest = metrics.highInterestDebts.reduce((sum, debt) => sum + (debt.monthlyInterest ?? 0), 0);
    factors.push({
      id: "high-interest-debt",
      area,
      status: "blocker",
      title: "High-interest debt",
      observed: `${names.join(", ")}.${interest > 0 ? ` About ${rupees(interest)} of interest a month.` : ""}`,
      rule: `Debt at ${assumptions.highInterestAnnualRate}% a year or more is dealt with before investing.`,
    });
  }
  const burden = metrics.debtBurden;
  if (burden !== null && burden >= assumptions.debtBurdenCaution) {
    const overLimit = burden >= assumptions.debtBurdenLimit;
    factors.push({
      id: "debt-burden",
      area,
      status: overLimit ? "blocker" : "caution",
      title: overLimit ? "Repayments take too much of your income" : "Repayments take a large share of income",
      observed: `${rupees(metrics.debtPayments)} of ${rupees(metrics.planningIncome)}, or ${percent(burden)}.`,
      rule: overLimit
        ? `Repayments of ${percent(assumptions.debtBurdenLimit)} of income or more block investing.`
        : `Above ${percent(assumptions.debtBurdenCaution)} is flagged, and ${percent(assumptions.debtBurdenLimit)} blocks investing.`,
    });
  }
  const waiting = metrics.debts.filter((debt) => debt.monthlyPayment === 0 && (debt.outstanding ?? 0) > 0 && !debt.highInterest);
  if (waiting.length > 0) {
    factors.push({
      id: "repayment-not-started",
      area,
      status: "caution",
      title: "A loan has no repayment yet",
      observed: `${waiting.map((debt) => DEBT_KIND_LABELS[debt.kind]).join(", ")}: balance owed, ₹0 a month today.`,
      rule: "When repayment starts, your monthly room will shrink.",
    });
  }
  if (metrics.debts.some((debt) => debt.rateUnknown && (debt.monthlyPayment > 0 || (debt.outstanding ?? 0) > 0))) {
    factors.push({
      id: "rate-unknown",
      area,
      status: "caution",
      title: "An interest rate is missing",
      observed: "A loan was entered without a rate, so it could not be checked for high interest.",
      rule: "Add the rate to have it assessed.",
    });
  }
  if (factors.length === 0) {
    factors.push({
      id: "debt-ok",
      area,
      status: "ok",
      title: metrics.debtPayments > 0 ? "Repayments are manageable" : "No loan or card repayments",
      observed:
        metrics.debtPayments > 0
          ? `${rupees(metrics.debtPayments)} a month, ${percent(metrics.debtBurden ?? 0)} of income, none classed as high-interest.`
          : "No monthly repayments entered.",
      rule: `Flagged above ${percent(assumptions.debtBurdenCaution)} of income or at ${assumptions.highInterestAnnualRate}% interest.`,
    });
  }
  return factors;
}

function emergencyFactor(metrics: Metrics, assumptions: Assumptions): Factor {
  const base = { id: "emergency", area: "emergency" as const };
  if (metrics.coverageMonths === null) {
    return {
      ...base,
      status: "gap",
      title: "Your emergency cushion can't be measured",
      observed: "Essential monthly costs add up to ₹0.",
      rule: "Enter what a month would cost if you had to pay your own way.",
    };
  }
  const saved = `${rupees(metrics.emergencySavings)} covers ${formatMonths(metrics.coverageMonths)} of ${rupees(metrics.essentialMonthlyCost)} essential costs.`;
  if (metrics.emergencySavings < starterTarget(metrics, assumptions)) {
    return {
      ...base,
      status: "blocker",
      title: assumptions.starterCoverMonths === 1 ? "Less than one month of costs saved" : "Starter emergency cushion not reached",
      observed: saved,
      rule: `At least ${formatMonths(assumptions.starterCoverMonths)} of essential costs comes first.`,
    };
  }
  if (metrics.emergencySavings < metrics.emergencyTarget) {
    return {
      ...base,
      status: "gap",
      title: "Emergency fund is below your target",
      observed: `${saved} ${rupees(metrics.emergencyGap)} to go.`,
      rule: `The target is ${formatMonths(metrics.targetMonths)}, or ${rupees(metrics.emergencyTarget)}.`,
    };
  }
  return {
    ...base,
    status: "ok",
    title: "Emergency fund meets your target",
    observed: saved,
    rule: `The target is ${formatMonths(metrics.targetMonths)}, or ${rupees(metrics.emergencyTarget)}.`,
  };
}

function upcomingFactor(metrics: Metrics, assumptions: Assumptions): Factor {
  const base = { id: "upcoming", area: "upcoming" as const };
  const rule = `Money for expenses due within ${assumptions.protectionWindowMonths} months is protected.`;
  if (metrics.monthlySetAside > 0 && metrics.monthlySetAside > Math.max(metrics.netCashFlow, 0)) {
    return {
      ...base,
      status: "blocker",
      title: "A coming expense is not covered",
      observed: `It needs ${rupees(metrics.monthlySetAside)} a month before it is due, and ${rupees(Math.max(metrics.netCashFlow, 0))} is left over.`,
      rule,
    };
  }
  if (metrics.monthlySetAside > 0) {
    const held = metrics.reservedFromSavings > 0 ? ` ${rupees(metrics.reservedFromSavings)} of savings is also held for it.` : "";
    return {
      ...base,
      status: "caution",
      title: "Set money aside for a coming expense",
      observed: `${rupees(metrics.monthlySetAside)} a month until it is due.${held}`,
      rule,
    };
  }
  if (metrics.reservedFromSavings > 0) {
    return {
      ...base,
      status: "ok",
      title: "Coming expenses are set aside",
      observed: `${rupees(metrics.reservedFromSavings)} of your savings is held for them and not counted as emergency money.`,
      rule,
    };
  }
  return {
    ...base,
    status: "ok",
    title: "No large expense due soon",
    observed: "Nothing entered needs to be paid from today's money.",
    rule,
  };
}

function investingFactors(metrics: Metrics, assumptions: Assumptions, others: Factor[]): Factor[] {
  const factors: Factor[] = [];
  const area = "investing" as const;
  const upcomingBlocks = others.some((factor) => factor.id === "upcoming" && factor.status === "blocker");
  if (metrics.commitmentShortfall > 0 && !upcomingBlocks) {
    factors.push({
      id: "overcommitted",
      area,
      status: "gap",
      title: "Your commitments are more than what is left",
      observed: `SIPs and set-asides total ${rupees(metrics.monthlyInvesting + metrics.monthlySetAside)}, which is ${rupees(metrics.commitmentShortfall)} more than the ${rupees(metrics.netCashFlow)} left over.`,
      rule: "Regular commitments have to fit inside monthly cash flow.",
    });
  } else if (
    metrics.netCashFlow > 0 &&
    !upcomingBlocks &&
    metrics.monthlyInvesting === 0 &&
    metrics.allocatableCash < assumptions.minimumExploreAmount
  ) {
    factors.push({
      id: "little-room",
      area,
      status: "gap",
      title: "Very little monthly room",
      observed: `${rupees(metrics.allocatableCash)} a month is free after set-asides and the safety margin.`,
      rule: `At least ${rupees(assumptions.minimumExploreAmount)} of free room is needed.`,
    });
  }
  const unfinished = [...others, ...factors].some((factor) => factor.status === "blocker" || factor.status === "gap");
  if (metrics.monthlyInvesting > 0 && unfinished) {
    factors.push({
      id: "investing-early",
      area,
      status: "caution",
      title: "You already invest while the basics are incomplete",
      observed: `${rupees(metrics.monthlyInvesting)} a month goes to SIPs or recurring investments.`,
      rule: "Consider whether some of it should build your cushion or clear debt first.",
    });
  }
  return factors;
}

export function buildFactors(
  profile: FinancialProfile,
  metrics: Metrics,
  assumptions: Assumptions,
): Factor[] {
  const factors = [
    incomeFactor(metrics, profile.incomeStability, assumptions),
    cashFlowFactor(metrics),
    ...debtFactors(metrics, assumptions),
    emergencyFactor(metrics, assumptions),
    upcomingFactor(metrics, assumptions),
  ];
  return [...factors, ...investingFactors(metrics, assumptions, factors)];
}

export function decideOutcome(factors: Factor[]): Outcome {
  if (factors.some((factor) => factor.status === "blocker")) return "not-ready";
  if (factors.some((factor) => factor.status === "gap")) return "build-foundation";
  return "ready-to-explore";
}

/**
 * Splits one month's allocatable cash in priority order: starter cushion, high-interest debt,
 * full emergency fund. Anything after that is investable only when the outcome is ready.
 */
export function allocate(metrics: Metrics, outcome: Outcome, assumptions: Assumptions): Allocation {
  let cash = metrics.allocatableCash;
  const take = (wanted: number) => {
    const amount = Math.min(cash, Math.max(0, wanted));
    cash -= amount;
    return amount;
  };

  const starter = take(starterTarget(metrics, assumptions) - metrics.emergencySavings);
  const owed = metrics.highInterestDebts.some((debt) => debt.outstanding === null)
    ? Number.POSITIVE_INFINITY
    : metrics.highInterestDebts.reduce((sum, debt) => sum + (debt.outstanding ?? 0), 0);
  const debt = take(metrics.highInterestDebts.length > 0 ? owed : 0);
  const fund = take(metrics.emergencyTarget - metrics.emergencySavings - starter);
  const investable = outcome === "ready-to-explore" ? Math.floor(cash / 100) * 100 : 0;
  const unassigned = cash - investable;

  const buckets: Bucket[] = [
    { id: "starter-buffer", label: "First month of emergency money", amount: starter },
    { id: "high-interest-debt", label: "Extra repayment on high-interest debt", amount: debt },
    { id: "emergency-fund", label: "Emergency fund", amount: fund },
    { id: "explore", label: "Could be invested (upper limit)", amount: investable },
    { id: "unassigned", label: "Left unassigned", amount: unassigned },
  ];

  return {
    buckets: buckets.filter((bucket) => bucket.amount > 0),
    investable,
    emergencyContribution: starter + fund,
  };
}

export function assessReadiness(
  profile: FinancialProfile,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): Assessment {
  checkAssumptions(assumptions);
  const metrics = calculateMetrics(profile, assumptions);
  const factors = buildFactors(profile, metrics, assumptions);
  const outcome = decideOutcome(factors);
  const allocation = allocate(metrics, outcome, assumptions);
  return {
    outcome,
    metrics,
    factors,
    allocation,
    explanation: buildExplanation({ profile, metrics, factors, outcome, allocation, assumptions }),
  };
}
