import type { Assumptions, DebtKind } from "@/engine/types";

/**
 * Every threshold the engine uses. These are working assumptions for this educational tool,
 * not universal financial rules.
 */
export const DEFAULT_ASSUMPTIONS: Assumptions = {
  targetMonthsByStability: { steady: 3, variable: 6, temporary: 6 },
  targetMonthsOverride: null,
  starterCoverMonths: 1,
  safetyMarginRate: 0.2,
  variableIncomeHaircut: 0.25,
  highInterestAnnualRate: 14,
  debtBurdenCaution: 0.3,
  debtBurdenLimit: 0.4,
  protectionWindowMonths: 12,
  minimumExploreAmount: 500,
  countDebtPaymentsAsEssential: true,
};

/** Plain-language reason for each threshold, shown in the interface and documentation. */
export const ASSUMPTION_RATIONALE = {
  targetMonths:
    "Three months is a common starting point when pay is steady. Six is used when pay varies or has an end date, because a gap is more likely. Change it if your situation needs more or less.",
  starterCover:
    "With less than one month of costs saved, a single missed payment or bill is likely to mean borrowing.",
  safetyMargin:
    "Months rarely go exactly to plan, so part of the free cash is left unassigned.",
  haircut:
    "When pay varies and you have not given a lowest month, the average is reduced so the plan does not depend on a good month.",
  highInterest:
    "Debt at this yearly rate or above grows faster than anyone can rely on an investment to grow.",
  debtBurden:
    "When repayments take a large share of income, there is little room to absorb a surprise.",
  protectionWindow:
    "Money needed within a year should not depend on market prices.",
  minimumExplore:
    "Below this amount there is too little room to start a regular investment without squeezing the month.",
  debtAsEssential:
    "Loan and card payments do not stop when income does, so the emergency fund has to cover them.",
} as const;

/** Debt kinds treated as high-interest when no rate is entered. */
export const ASSUMED_HIGH_INTEREST: Record<DebtKind, boolean | null> = {
  "credit-card": true,
  bnpl: true,
  personal: true,
  education: false,
  vehicle: false,
  home: false,
  family: false,
  other: null,
};

export const DEBT_KIND_LABELS: Record<DebtKind, string> = {
  "credit-card": "Credit card balance carried over",
  bnpl: "Buy-now-pay-later or loan app",
  personal: "Personal loan",
  education: "Education loan",
  vehicle: "Vehicle loan",
  home: "Home loan",
  family: "Money owed to family or friends",
  other: "Other loan",
};

export const TARGET_MONTHS_LIMITS = { min: 1, max: 12 } as const;
export const SAFETY_MARGIN_LIMITS = { min: 0, max: 0.5 } as const;
export const HAIRCUT_LIMITS = { min: 0.1, max: 0.5 } as const;

/** Throws on a configuration that would make results meaningless. */
export function checkAssumptions(a: Assumptions): void {
  const months = [
    ...Object.values(a.targetMonthsByStability),
    a.targetMonthsOverride ?? TARGET_MONTHS_LIMITS.min,
  ];
  if (months.some((m) => !Number.isFinite(m) || m < TARGET_MONTHS_LIMITS.min || m > TARGET_MONTHS_LIMITS.max)) {
    throw new Error("Emergency target months must be between 1 and 12.");
  }
  if (!(a.safetyMarginRate >= 0 && a.safetyMarginRate < 1)) {
    throw new Error("Safety margin must be at least 0 and below 1.");
  }
  if (!(a.variableIncomeHaircut >= 0 && a.variableIncomeHaircut < 1)) {
    throw new Error("Income haircut must be at least 0 and below 1.");
  }
  if (!(a.starterCoverMonths >= 0) || !(a.minimumExploreAmount >= 0) || !(a.protectionWindowMonths >= 0)) {
    throw new Error("Assumptions cannot be negative.");
  }
  if (!(a.debtBurdenCaution <= a.debtBurdenLimit) || !(a.highInterestAnnualRate >= 0)) {
    throw new Error("Debt thresholds are inconsistent.");
  }
}

export function withAssumptions(overrides: Partial<Assumptions> = {}): Assumptions {
  const next = { ...DEFAULT_ASSUMPTIONS, ...overrides };
  checkAssumptions(next);
  return next;
}
