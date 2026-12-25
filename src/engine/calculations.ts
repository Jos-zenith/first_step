import { ASSUMED_HIGH_INTEREST, DEFAULT_ASSUMPTIONS } from "@/engine/config";
import type {
  AssessedDebt,
  Assumptions,
  Debt,
  FinancialProfile,
  IncomeAdjustment,
  Metrics,
  UpcomingExpense,
} from "@/engine/types";

function assertAmount(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a finite number of zero or more.`);
  }
}

function assertProfile(profile: FinancialProfile): void {
  assertAmount(profile.monthlyIncome, "Monthly income");
  assertAmount(profile.essentialExpenses, "Essential expenses");
  assertAmount(profile.discretionaryExpenses, "Other spending");
  assertAmount(profile.liquidSavings, "Liquid savings");
  assertAmount(profile.investmentsValue, "Investments");
  assertAmount(profile.monthlyInvesting, "Monthly investing");
  if (profile.lowestMonthlyIncome !== null) assertAmount(profile.lowestMonthlyIncome, "Lowest month");
  for (const debt of profile.debts) {
    assertAmount(debt.monthlyPayment, "Repayment");
    if (debt.outstanding !== null) assertAmount(debt.outstanding, "Balance");
    if (debt.annualRate !== null) assertAmount(debt.annualRate, "Interest rate");
  }
  for (const expense of profile.upcomingExpenses) {
    assertAmount(expense.amount, "Upcoming expense");
    if (!Number.isFinite(expense.monthsAway) || expense.monthsAway < 1) {
      throw new Error("Upcoming expenses must be at least one month away.");
    }
  }
}

/** The income the plan is built on. Variable earners are planned on a lean month. */
export function planningIncome(
  profile: Pick<FinancialProfile, "monthlyIncome" | "incomeStability" | "lowestMonthlyIncome">,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): { amount: number; adjustment: IncomeAdjustment } {
  if (profile.incomeStability !== "variable") {
    return { amount: profile.monthlyIncome, adjustment: "none" };
  }
  if (profile.lowestMonthlyIncome !== null) {
    return {
      amount: Math.min(profile.monthlyIncome, profile.lowestMonthlyIncome),
      adjustment: "lowest-month",
    };
  }
  return {
    amount: Math.floor(profile.monthlyIncome * (1 - assumptions.variableIncomeHaircut)),
    adjustment: "haircut",
  };
}

/** Income minus essential spending, other spending and repayments. Can be negative. */
export function netCashFlow(
  income: number,
  essential: number,
  discretionary: number,
  debtPayments: number,
): number {
  return income - essential - discretionary - debtPayments;
}

export function debtBurden(debtPayments: number, income: number): number | null {
  if (income <= 0) return null;
  return debtPayments / income;
}

export function emergencyCoverage(emergencySavings: number, essentialMonthlyCost: number): number | null {
  if (essentialMonthlyCost <= 0) return null;
  return Math.max(emergencySavings, 0) / essentialMonthlyCost;
}

/** Whole months to save `gap` at `monthly`. 0 when there is no gap, null when nothing is being saved. */
export function monthsToReach(gap: number, monthly: number): number | null {
  if (gap <= 0) return 0;
  if (monthly <= 0) return null;
  return Math.ceil(gap / monthly);
}

export function assessDebt(debt: Debt, assumptions: Assumptions = DEFAULT_ASSUMPTIONS): AssessedDebt {
  const stillOwed = debt.monthlyPayment > 0 || (debt.outstanding ?? 0) > 0;
  const assumed = ASSUMED_HIGH_INTEREST[debt.kind];
  const rateKnown = debt.annualRate !== null;
  const expensive = rateKnown
    ? (debt.annualRate as number) >= assumptions.highInterestAnnualRate
    : assumed === true;
  return {
    ...debt,
    highInterest: stillOwed && expensive,
    rateAssumed: !rateKnown && assumed !== null,
    rateUnknown: !rateKnown && assumed === null,
    monthlyInterest:
      rateKnown && debt.outstanding !== null
        ? Math.round((debt.outstanding * (debt.annualRate as number)) / 100 / 12)
        : null,
  };
}

/**
 * Protects money for expenses due within the window. Expenses paid from savings are reserved,
 * soonest first. Anything not covered becomes a monthly set-aside before it is due.
 */
export function protectUpcoming(
  expenses: UpcomingExpense[],
  liquidSavings: number,
  windowMonths: number,
): { total: number; reservedFromSavings: number; monthlySetAside: number } {
  const due = expenses
    .filter((expense) => expense.amount > 0 && expense.monthsAway <= windowMonths)
    .sort((a, b) => a.monthsAway - b.monthsAway);
  let remaining = liquidSavings;
  let reserved = 0;
  let monthly = 0;
  let total = 0;
  for (const expense of due) {
    total += expense.amount;
    let unfunded = expense.amount;
    if (expense.payFrom === "savings") {
      const take = Math.min(remaining, expense.amount);
      remaining -= take;
      reserved += take;
      unfunded -= take;
    }
    monthly += Math.ceil(unfunded / expense.monthsAway);
  }
  return { total, reservedFromSavings: reserved, monthlySetAside: monthly };
}

export function calculateMetrics(
  profile: FinancialProfile,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): Metrics {
  assertProfile(profile);
  const income = planningIncome(profile, assumptions);
  const debts = profile.debts.map((debt) => assessDebt(debt, assumptions));
  const debtPayments = debts.reduce((sum, debt) => sum + debt.monthlyPayment, 0);
  const cashFlow = netCashFlow(
    income.amount,
    profile.essentialExpenses,
    profile.discretionaryExpenses,
    debtPayments,
  );
  const essentialMonthlyCost =
    profile.essentialExpenses + (assumptions.countDebtPaymentsAsEssential ? debtPayments : 0);
  const upcoming = protectUpcoming(
    profile.upcomingExpenses,
    profile.liquidSavings,
    assumptions.protectionWindowMonths,
  );
  const emergencySavings = profile.liquidSavings - upcoming.reservedFromSavings;
  const targetMonths =
    assumptions.targetMonthsOverride ?? assumptions.targetMonthsByStability[profile.incomeStability];
  const emergencyTarget = Math.round(essentialMonthlyCost * targetMonths);
  const committed = upcoming.monthlySetAside + profile.monthlyInvesting;
  const flexibleCash = Math.max(0, cashFlow - committed);
  const safetyMargin = Math.round(flexibleCash * assumptions.safetyMarginRate);

  return {
    typicalIncome: profile.monthlyIncome,
    planningIncome: income.amount,
    incomeAdjustment: income.adjustment,
    essentialExpenses: profile.essentialExpenses,
    discretionaryExpenses: profile.discretionaryExpenses,
    debtPayments,
    totalOutflow: profile.essentialExpenses + profile.discretionaryExpenses + debtPayments,
    netCashFlow: cashFlow,
    essentialMonthlyCost,
    debtBurden: debtBurden(debtPayments, income.amount),
    debts,
    highInterestDebts: debts.filter((debt) => debt.highInterest),
    upcomingWithinWindow: upcoming.total,
    reservedFromSavings: upcoming.reservedFromSavings,
    emergencySavings,
    monthlySetAside: upcoming.monthlySetAside,
    monthlyInvesting: profile.monthlyInvesting,
    investmentsValue: profile.investmentsValue,
    liquidSavings: profile.liquidSavings,
    coverageMonths: emergencyCoverage(emergencySavings, essentialMonthlyCost),
    targetMonths,
    emergencyTarget,
    emergencyGap: Math.max(emergencyTarget - emergencySavings, 0),
    flexibleCash,
    safetyMargin,
    allocatableCash: flexibleCash - safetyMargin,
    commitmentShortfall: cashFlow > 0 ? Math.max(0, committed - cashFlow) : 0,
  };
}
