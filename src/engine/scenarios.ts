/**
 * Hypothetical stress tests. Each one changes the inputs and re-runs the same readiness
 * engine, so a shock and the main result can never follow different rules.
 */
import { emergencyCoverage } from "@/engine/calculations";
import { DEFAULT_ASSUMPTIONS } from "@/engine/config";
import { formatMonths, rupees } from "@/engine/format";
import { assessReadiness } from "@/engine/readiness";
import type { Assumptions, FinancialProfile, Outcome } from "@/engine/types";

export type ShockId = "income-drop" | "surprise-expense" | "market-fall" | "cost-rise" | "income-stop";

export interface ShockDefinition {
  id: ShockId;
  label: string;
  question: string;
  unit: "percent" | "rupees" | "months";
  defaultValue: number;
  min: number;
  max: number;
  step: number;
}

export const SHOCKS: ShockDefinition[] = [
  { id: "income-drop", label: "Income falls", question: "What if your income falls?", unit: "percent", defaultValue: 20, min: 5, max: 60, step: 5 },
  { id: "surprise-expense", label: "Surprise bill", question: "What if an unexpected expense arrives?", unit: "rupees", defaultValue: 10_000, min: 1_000, max: 100_000, step: 1_000 },
  { id: "market-fall", label: "Markets fall", question: "What if your investments decline?", unit: "percent", defaultValue: 15, min: 5, max: 50, step: 5 },
  { id: "cost-rise", label: "Costs rise", question: "What if monthly expenses go up?", unit: "percent", defaultValue: 10, min: 5, max: 40, step: 5 },
  { id: "income-stop", label: "Income stops", question: "What if your income stops for a while?", unit: "months", defaultValue: 3, min: 1, max: 12, step: 1 },
];

/** Used to make a market fall visible when nothing is invested yet. */
export const HYPOTHETICAL_HOLDING = 10_000;

export interface Impact {
  label: string;
  before: string;
  after: string;
}

export interface ShockResult {
  id: ShockId;
  value: number;
  /** One sentence saying what happens, in rupees. */
  headline: string;
  impacts: Impact[];
  outcomeBefore: Outcome;
  outcomeAfter: Outcome;
  cashFlowBefore: number;
  cashFlowAfter: number;
  coverBefore: number | null;
  coverAfter: number | null;
  /** Money that savings could not cover and would have to be borrowed or found. */
  shortfall: number;
}

const cover = (months: number | null) => (months === null ? "Not measurable" : formatMonths(months));
const signed = (value: number) => (value < 0 ? `${rupees(-value)} short` : rupees(value));

export function shockValueLabel(shock: ShockDefinition, value: number): string {
  if (shock.unit === "percent") return `${value}%`;
  if (shock.unit === "rupees") return rupees(value);
  return `${value} ${value === 1 ? "month" : "months"}`;
}

export function runShock(
  profile: FinancialProfile,
  id: ShockId,
  value: number,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): ShockResult {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("A scenario value must be zero or more.");
  }
  const before = assessReadiness(profile, assumptions);
  const m = before.metrics;
  let shocked = profile;
  let shortfall = 0;

  if (id === "income-drop") {
    const keep = 1 - Math.min(value, 100) / 100;
    shocked = {
      ...profile,
      monthlyIncome: Math.round(profile.monthlyIncome * keep),
      lowestMonthlyIncome:
        profile.lowestMonthlyIncome === null ? null : Math.round(profile.lowestMonthlyIncome * keep),
    };
  } else if (id === "surprise-expense") {
    shortfall = Math.max(0, value - m.emergencySavings);
    shocked = { ...profile, liquidSavings: Math.max(0, profile.liquidSavings - value) };
  } else if (id === "market-fall") {
    shocked = {
      ...profile,
      investmentsValue: Math.round(profile.investmentsValue * (1 - Math.min(value, 100) / 100)),
    };
  } else if (id === "cost-rise") {
    const factor = 1 + value / 100;
    shocked = {
      ...profile,
      essentialExpenses: Math.round(profile.essentialExpenses * factor),
      discretionaryExpenses: Math.round(profile.discretionaryExpenses * factor),
    };
  }

  // Income stopping: other spending and SIPs pause; essentials, repayments and due bills do not.
  let gapNeed = 0;
  let gapFromSavings = 0;
  if (id === "income-stop") {
    gapNeed = (m.essentialMonthlyCost + m.monthlySetAside) * value;
    gapFromSavings = Math.min(gapNeed, m.emergencySavings);
    shortfall = gapNeed - gapFromSavings;
    shocked = { ...profile, liquidSavings: profile.liquidSavings - gapFromSavings };
  }

  const after = assessReadiness(shocked, assumptions);
  const a = after.metrics;

  const coverRow: Impact = { label: "Emergency cover", before: cover(m.coverageMonths), after: cover(a.coverageMonths) };
  const flowRow: Impact = { label: "Left over each month", before: signed(m.netCashFlow), after: signed(a.netCashFlow) };
  const savingsRow: Impact = { label: "Emergency savings", before: rupees(m.emergencySavings), after: rupees(a.emergencySavings) };

  let headline: string;
  let impacts: Impact[];

  if (id === "income-drop" || id === "cost-rise") {
    const change = a.netCashFlow - m.netCashFlow;
    headline =
      a.netCashFlow < 0
        ? `You would be ${rupees(-a.netCashFlow)} short every month, ${rupees(-change)} worse than today.`
        : `You would have ${rupees(a.netCashFlow)} left each month, ${rupees(-change)} less than today.`;
    impacts = [
      id === "income-drop"
        ? { label: "Income used for planning", before: rupees(m.planningIncome), after: rupees(a.planningIncome) }
        : { label: "Monthly spending and repayments", before: rupees(m.totalOutflow), after: rupees(a.totalOutflow) },
      flowRow,
      coverRow,
      { label: "Emergency target", before: rupees(m.emergencyTarget), after: rupees(a.emergencyTarget) },
    ];
  } else if (id === "surprise-expense") {
    headline =
      shortfall > 0
        ? `Your emergency savings would cover ${rupees(value - shortfall)}. The other ${rupees(shortfall)} would have to be borrowed or taken from money meant for something else.`
        : `Your emergency savings could pay it, leaving ${rupees(a.emergencySavings)}.`;
    impacts = [savingsRow, coverRow, { label: "Still needed for your target", before: rupees(m.emergencyGap), after: rupees(a.emergencyGap) }];
  } else if (id === "market-fall") {
    const invested = profile.investmentsValue;
    const base = invested > 0 ? invested : HYPOTHETICAL_HOLDING;
    const left = Math.round(base * (1 - Math.min(value, 100) / 100));
    headline =
      invested > 0
        ? `Your ${rupees(base)} of investments would be worth ${rupees(left)}, down ${rupees(base - left)}.`
        : `You have nothing invested yet. As an example, ${rupees(base)} would become ${rupees(left)}, down ${rupees(base - left)}.`;
    impacts = [
      { label: invested > 0 ? "Your investments" : "Example holding", before: rupees(base), after: rupees(left) },
      coverRow,
    ];
  } else {
    const lasts = emergencyCoverage(m.emergencySavings, m.essentialMonthlyCost + m.monthlySetAside);
    headline =
      shortfall > 0
        ? `You would need ${rupees(gapNeed)}. Savings last ${lasts === null ? "an unmeasured time" : formatMonths(lasts)}, leaving ${rupees(shortfall)} uncovered.`
        : `You would use ${rupees(gapFromSavings)} of savings and still have ${rupees(a.emergencySavings)}.`;
    impacts = [
      { label: `Needed for ${value} ${value === 1 ? "month" : "months"}`, before: rupees(0), after: rupees(gapNeed) },
      savingsRow,
      coverRow,
    ];
  }

  return {
    id,
    value,
    headline,
    impacts,
    outcomeBefore: before.outcome,
    outcomeAfter: after.outcome,
    cashFlowBefore: m.netCashFlow,
    cashFlowAfter: id === "income-stop" ? -(m.essentialMonthlyCost + m.monthlySetAside) : a.netCashFlow,
    coverBefore: m.coverageMonths,
    coverAfter: a.coverageMonths,
    shortfall,
  };
}
