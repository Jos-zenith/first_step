import type { FinancialProfile } from "../src/engine/types.ts";

export function profile(overrides: Partial<FinancialProfile> = {}): FinancialProfile {
  return {
    monthlyIncome: 60000,
    incomeType: "salary",
    incomeStability: "steady",
    lowestMonthlyIncome: null,
    essentialExpenses: 30000,
    discretionaryExpenses: 10000,
    debts: [],
    liquidSavings: 100000,
    investmentsValue: 0,
    monthlyInvesting: 0,
    upcomingExpenses: [],
    ...overrides,
  };
}
