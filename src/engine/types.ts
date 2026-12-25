/**
 * Data contracts for the readiness engine. Every amount is whole rupees.
 *
 * Inclusion rules (these prevent double counting):
 * - essentialExpenses: living costs you cannot skip. Never includes EMIs or card payments.
 * - discretionaryExpenses: everything else you spend. Never includes EMIs or card payments.
 * - debts[].monthlyPayment: the only place loan and card repayments are entered.
 * - monthlyInvesting: SIPs already running. Not an expense; subtracted as a commitment.
 * - liquidSavings: all money usable within days, including money meant for upcoming expenses.
 * - investmentsValue: market-linked holdings. Never counted as emergency savings.
 */

export type IncomeType = "salary" | "stipend" | "freelance" | "allowance";

export type IncomeStability = "steady" | "variable" | "temporary";

export type DebtKind =
  | "credit-card"
  | "bnpl"
  | "personal"
  | "education"
  | "vehicle"
  | "home"
  | "family"
  | "other";

export interface Debt {
  id: string;
  kind: DebtKind;
  monthlyPayment: number;
  /** Balance still owed. null when the person did not enter it. */
  outstanding: number | null;
  /** Yearly interest rate in percent. null when the person did not enter it. */
  annualRate: number | null;
}

export interface UpcomingExpense {
  id: string;
  label: string;
  amount: number;
  monthsAway: number;
  payFrom: "savings" | "income";
}

export interface FinancialProfile {
  /** Usual monthly take-home. For variable income, the recent average. */
  monthlyIncome: number;
  incomeType: IncomeType;
  incomeStability: IncomeStability;
  lowestMonthlyIncome: number | null;
  essentialExpenses: number;
  discretionaryExpenses: number;
  debts: Debt[];
  liquidSavings: number;
  investmentsValue: number;
  monthlyInvesting: number;
  upcomingExpenses: UpcomingExpense[];
}

export interface Assumptions {
  targetMonthsByStability: Record<IncomeStability, number>;
  /** The person's own emergency target, in months. null uses the default above. */
  targetMonthsOverride: number | null;
  starterCoverMonths: number;
  safetyMarginRate: number;
  variableIncomeHaircut: number;
  highInterestAnnualRate: number;
  debtBurdenCaution: number;
  debtBurdenLimit: number;
  protectionWindowMonths: number;
  minimumExploreAmount: number;
  countDebtPaymentsAsEssential: boolean;
}

export type IncomeAdjustment = "none" | "lowest-month" | "haircut";

export interface AssessedDebt extends Debt {
  highInterest: boolean;
  /** true when the classification relied on the debt kind because no rate was entered. */
  rateAssumed: boolean;
  rateUnknown: boolean;
  monthlyInterest: number | null;
}

export interface Metrics {
  typicalIncome: number;
  planningIncome: number;
  incomeAdjustment: IncomeAdjustment;
  essentialExpenses: number;
  discretionaryExpenses: number;
  debtPayments: number;
  totalOutflow: number;
  /** planningIncome minus expenses and repayments. Negative means a deficit. */
  netCashFlow: number;
  /** The monthly amount an emergency fund has to cover. */
  essentialMonthlyCost: number;
  /** Repayments divided by planning income. null without income. */
  debtBurden: number | null;
  debts: AssessedDebt[];
  highInterestDebts: AssessedDebt[];
  upcomingWithinWindow: number;
  reservedFromSavings: number;
  emergencySavings: number;
  monthlySetAside: number;
  monthlyInvesting: number;
  investmentsValue: number;
  liquidSavings: number;
  /** null when essential monthly cost is zero. */
  coverageMonths: number | null;
  targetMonths: number;
  emergencyTarget: number;
  emergencyGap: number;
  /** Net cash flow left after upcoming set-asides and existing SIPs. */
  flexibleCash: number;
  safetyMargin: number;
  allocatableCash: number;
  /** How far set-asides and SIPs exceed net cash flow. */
  commitmentShortfall: number;
}

export type Outcome = "not-ready" | "build-foundation" | "ready-to-explore";

export type FactorStatus = "blocker" | "gap" | "caution" | "ok";

export type FactorArea = "income" | "cashflow" | "debt" | "emergency" | "upcoming" | "investing";

export interface Factor {
  id: string;
  area: FactorArea;
  status: FactorStatus;
  title: string;
  /** What was observed, with the numbers. */
  observed: string;
  /** The rule that was applied. */
  rule: string;
}

export type BucketId = "starter-buffer" | "high-interest-debt" | "emergency-fund" | "unassigned" | "explore";

export interface Bucket {
  id: BucketId;
  label: string;
  amount: number;
}

export interface Allocation {
  buckets: Bucket[];
  /** Ceiling for new investing each month. 0 unless the outcome is ready-to-explore. */
  investable: number;
  emergencyContribution: number;
}

export interface NextStep {
  id: string;
  title: string;
  detail: string;
}

export interface Explanation {
  headline: string;
  summary: string;
  reasons: Factor[];
  strengths: Factor[];
  cautions: Factor[];
  nextSteps: NextStep[];
  whatCouldChange: string[];
  assumptions: string[];
  limitations: string[];
}

export interface Assessment {
  outcome: Outcome;
  metrics: Metrics;
  factors: Factor[];
  allocation: Allocation;
  explanation: Explanation;
}
