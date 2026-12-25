import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assessDebt,
  calculateMetrics,
  debtBurden,
  emergencyCoverage,
  monthsToReach,
  netCashFlow,
  planningIncome,
  protectUpcoming,
} from "../src/engine/calculations.ts";
import { withAssumptions } from "../src/engine/config.ts";
import { formatMonths, percent } from "../src/engine/format.ts";
import { assessReadiness } from "../src/engine/readiness.ts";
import type { Debt } from "../src/engine/types.ts";
import { profile } from "./fixtures.mts";

const debt = (overrides: Partial<Debt> = {}): Debt => ({
  id: "d",
  kind: "other",
  monthlyPayment: 1000,
  outstanding: null,
  annualRate: null,
  ...overrides,
});
const factor = (p: Parameters<typeof profile>[0], id: string) =>
  assessReadiness(profile(p)).factors.find((f) => f.id === id);

describe("formulas", () => {
  it("net cash flow can be negative and counts repayments once", () => {
    assert.equal(netCashFlow(30000, 20000, 8000, 5000), -3000);
    const m = calculateMetrics(profile({ debts: [debt({ monthlyPayment: 5000, annualRate: 9 })] }));
    assert.equal(m.totalOutflow, 45000);
    assert.equal(m.netCashFlow, 15000);
    assert.equal(m.essentialMonthlyCost, 35000);
  });

  it("debt burden and coverage guard against dividing by zero", () => {
    assert.equal(debtBurden(5000, 20000), 0.25);
    assert.equal(debtBurden(5000, 0), null);
    assert.equal(emergencyCoverage(60000, 20000), 3);
    assert.equal(emergencyCoverage(60000, 0), null);
  });

  it("time to target rounds up and admits when it cannot be reached", () => {
    assert.equal(monthsToReach(10000, 3000), 4);
    assert.equal(monthsToReach(0, 0), 0);
    assert.equal(monthsToReach(1, 0), null);
  });

  it("plans variable income on the lean month, never above the average", () => {
    const base = { monthlyIncome: 40000, incomeStability: "variable" as const };
    assert.deepEqual(planningIncome({ ...base, lowestMonthlyIncome: 25000 }), { amount: 25000, adjustment: "lowest-month" });
    assert.deepEqual(planningIncome({ ...base, lowestMonthlyIncome: null }), { amount: 30000, adjustment: "haircut" });
    assert.equal(planningIncome({ ...base, lowestMonthlyIncome: 50000 }).amount, 40000);
    assert.equal(planningIncome({ ...base, incomeStability: "steady", lowestMonthlyIncome: 1 }).amount, 40000);
  });

  it("reserves savings soonest first and turns the rest into a monthly set-aside", () => {
    const result = protectUpcoming(
      [
        { id: "b", label: "Later", amount: 5000, monthsAway: 10, payFrom: "income" },
        { id: "a", label: "Soon", amount: 15000, monthsAway: 3, payFrom: "savings" },
        { id: "c", label: "Far", amount: 90000, monthsAway: 24, payFrom: "savings" },
      ],
      10000,
      12,
    );
    assert.deepEqual(result, { total: 20000, reservedFromSavings: 10000, monthlySetAside: 1667 + 500 });
  });

  it("classifies interest by rate, and by kind only when no rate is given", () => {
    assert.equal(assessDebt(debt({ annualRate: 14 })).highInterest, true);
    assert.equal(assessDebt(debt({ annualRate: 13.99 })).highInterest, false);
    assert.equal(assessDebt(debt({ kind: "credit-card" })).highInterest, true);
    assert.equal(assessDebt(debt({ kind: "credit-card", annualRate: 0 })).highInterest, false);
    assert.equal(assessDebt(debt({ kind: "education" })).highInterest, false);
    assert.equal(assessDebt(debt({ kind: "other" })).rateUnknown, true);
    assert.equal(assessDebt(debt({ kind: "credit-card", monthlyPayment: 0, outstanding: 0 })).highInterest, false);
  });

  it("refuses impossible numbers and configurations", () => {
    assert.throws(() => calculateMetrics(profile({ liquidSavings: -1 })));
    assert.throws(() => calculateMetrics(profile({ monthlyIncome: Number.NaN })));
    assert.throws(() => withAssumptions({ targetMonthsOverride: 0 }));
    assert.throws(() => withAssumptions({ safetyMarginRate: 1 }));
    assert.throws(() => withAssumptions({ debtBurdenCaution: 0.5 }));
  });

  it("never rounds a figure up past a threshold", () => {
    assert.equal(formatMonths(2.97), "2.9 months");
    assert.equal(formatMonths(1), "1 month");
    assert.equal(percent(0.3996), "39%");
  });
});

describe("decision rule boundaries", () => {
  it("meets the target at exactly the target and not one rupee below", () => {
    assert.equal(assessReadiness(profile({ liquidSavings: 90000 })).outcome, "ready-to-explore");
    assert.equal(assessReadiness(profile({ liquidSavings: 89999 })).outcome, "build-foundation");
    assert.equal(assessReadiness(profile({ liquidSavings: 30000 })).outcome, "build-foundation");
    assert.equal(assessReadiness(profile({ liquidSavings: 29999 })).outcome, "not-ready");
  });

  it("blocks at a 40% debt burden and only cautions just below it", () => {
    const at = (payment: number) =>
      factor({ debts: [debt({ monthlyPayment: payment, annualRate: 8 })], essentialExpenses: 10000, liquidSavings: 500000 }, "debt-burden");
    assert.equal(at(24000)?.status, "blocker");
    assert.equal(at(23999)?.status, "caution");
    assert.equal(at(17999), undefined);
  });

  it("treats exactly nothing left over as not ready", () => {
    const a = assessReadiness(profile({ monthlyIncome: 40000, liquidSavings: 500000 }));
    assert.equal(a.metrics.netCashFlow, 0);
    assert.equal(a.outcome, "not-ready");
  });

  it("never reports readiness from a zero it cannot measure", () => {
    const a = assessReadiness(profile({ essentialExpenses: 0, discretionaryExpenses: 0, liquidSavings: 500000 }));
    assert.equal(a.metrics.coverageMonths, null);
    assert.equal(a.outcome, "build-foundation");
    assert.equal(a.allocation.investable, 0);
    assert.ok(a.explanation.nextSteps.some((s) => s.id === "enter-costs"));
  });

  it("is ready but adds nothing when existing SIPs already use the room", () => {
    const a = assessReadiness(profile({ monthlyInvesting: 20000 }));
    assert.equal(a.outcome, "ready-to-explore");
    assert.equal(a.allocation.investable, 0);
    assert.match(a.explanation.summary, /already uses the room/);
  });

  it("flags commitments that exceed the surplus", () => {
    const a = assessReadiness(profile({ monthlyInvesting: 25000 }));
    assert.equal(a.metrics.commitmentShortfall, 5000);
    assert.equal(a.outcome, "build-foundation");
    assert.ok(a.factors.some((f) => f.id === "investing-early"));
  });

  it("flags very little monthly room", () => {
    assert.equal(factor({ monthlyIncome: 40500 }, "little-room")?.status, "gap");
    assert.equal(factor({ monthlyIncome: 40700 }, "little-room"), undefined);
  });

  it("blocks when a known expense cannot be funded", () => {
    const f = factor(
      { liquidSavings: 0, upcomingExpenses: [{ id: "x", label: "Fee", amount: 100000, monthsAway: 2, payFrom: "income" }] },
      "upcoming",
    );
    assert.equal(f?.status, "blocker");
  });

  it("notes a loan whose repayment has not started", () => {
    const f = factor({ debts: [debt({ kind: "education", monthlyPayment: 0, outstanding: 200000 })] }, "repayment-not-started");
    assert.equal(f?.status, "caution");
  });

  it("uses the person's own target and says so", () => {
    const a = assessReadiness(profile({ liquidSavings: 100000 }), withAssumptions({ targetMonthsOverride: 6 }));
    assert.equal(a.metrics.emergencyTarget, 180000);
    assert.equal(a.outcome, "build-foundation");
    assert.ok(a.explanation.assumptions.some((line) => /6 months, chosen by you/.test(line)));
  });

  it("updates every dependent output when one input changes", () => {
    const before = assessReadiness(profile({ liquidSavings: 40000 }));
    const after = assessReadiness(profile({ liquidSavings: 100000 }));
    assert.equal(before.metrics.emergencyGap, 50000);
    assert.equal(after.metrics.emergencyGap, 0);
    assert.notEqual(before.outcome, after.outcome);
    assert.notDeepEqual(before.allocation, after.allocation);
    assert.notEqual(before.explanation.summary, after.explanation.summary);
    assert.notDeepEqual(before.explanation.nextSteps, after.explanation.nextSteps);
  });
});
