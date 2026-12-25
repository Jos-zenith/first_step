/** Thousands of generated profiles, checked against the safety rules that must always hold. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withAssumptions } from "../src/engine/config.ts";
import { assessReadiness } from "../src/engine/readiness.ts";
import { runShock, SHOCKS } from "../src/engine/scenarios.ts";
import type { DebtKind, FinancialProfile } from "../src/engine/types.ts";

let seed = 20261224;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T,>(values: readonly T[]) => values[Math.floor(random() * values.length)];
const money = (max: number) => pick([0, Math.floor(random() * max), Math.floor(random() * max), max]);

function generate(): FinancialProfile {
  const income = money(150000);
  const kinds: DebtKind[] = ["credit-card", "bnpl", "personal", "education", "vehicle", "home", "family", "other"];
  return {
    monthlyIncome: income,
    incomeType: pick(["salary", "stipend", "freelance", "allowance"] as const),
    incomeStability: pick(["steady", "variable", "temporary"] as const),
    lowestMonthlyIncome: pick([null, Math.floor(income * random())]),
    essentialExpenses: money(60000),
    discretionaryExpenses: money(30000),
    debts: Array.from({ length: pick([0, 0, 1, 2]) }, (_, i) => ({
      id: `d${i}`,
      kind: pick(kinds),
      monthlyPayment: money(30000),
      outstanding: pick([null, money(300000)]),
      annualRate: pick([null, 0, 9, 14, 42]),
    })),
    liquidSavings: money(800000),
    investmentsValue: money(200000),
    monthlyInvesting: pick([0, 0, money(20000)]),
    upcomingExpenses: Array.from({ length: pick([0, 0, 1, 2]) }, (_, i) => ({
      id: `u${i}`,
      label: "Bill",
      amount: 1 + money(200000),
      monthsAway: 1 + Math.floor(random() * 36),
      payFrom: pick(["savings", "income"] as const),
    })),
  };
}

describe("safety invariants", () => {
  it("hold for 3,000 generated profiles", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i += 1) {
      const p = generate();
      const assumptions = withAssumptions({ targetMonthsOverride: pick([null, 1, 3, 12]), safetyMarginRate: pick([0, 0.2, 0.5]) });
      const a = assessReadiness(p, assumptions);
      const m = a.metrics;
      const label = `case ${i}: ${JSON.stringify(p)}`;
      seen.add(a.outcome);

      assert.ok(a.allocation.investable >= 0 && a.allocation.investable % 100 === 0, label);
      if (a.allocation.investable > 0) {
        assert.equal(a.outcome, "ready-to-explore", label);
        assert.ok(m.netCashFlow > 0, label);
        assert.equal(m.highInterestDebts.length, 0, label);
        assert.ok(m.essentialMonthlyCost > 0 && m.emergencySavings >= m.emergencyTarget, label);
        assert.ok(a.allocation.investable <= m.netCashFlow - m.monthlySetAside - m.monthlyInvesting, label);
      }
      if (m.netCashFlow <= 0 || m.planningIncome === 0 || m.highInterestDebts.length > 0) {
        assert.equal(a.outcome, "not-ready", label);
      }
      assert.equal(a.allocation.buckets.reduce((sum, b) => sum + b.amount, 0), m.allocatableCash, label);
      assert.ok(m.emergencySavings >= 0 && m.emergencySavings <= p.liquidSavings, label);
      assert.ok(a.explanation.nextSteps.length >= 1 && a.explanation.nextSteps.length <= 4, label);
      if (a.outcome !== "ready-to-explore") {
        assert.ok(a.explanation.reasons.length > 0 && a.explanation.whatCouldChange.length > 0, label);
      }
      assert.doesNotMatch(JSON.stringify(a.explanation), /NaN|undefined|Infinity|null/, label);
    }
    assert.equal(seen.size, 3, "the generator should reach all three outcomes");
  });

  it("run every shock without producing broken text", () => {
    for (let i = 0; i < 300; i += 1) {
      const p = generate();
      for (const shock of SHOCKS) {
        const result = runShock(p, shock.id, shock.defaultValue);
        assert.ok(result.shortfall >= 0);
        assert.doesNotMatch(JSON.stringify([result.headline, result.impacts]), /NaN|undefined|Infinity/);
      }
    }
  });
});
