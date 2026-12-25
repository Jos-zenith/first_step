/** Ten required scenarios. Expected figures were worked out by hand from the documented rules. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assessReadiness } from "../src/engine/readiness.ts";
import type { Assessment } from "../src/engine/types.ts";
import { profile } from "./fixtures.mts";

const ids = (a: Assessment, status: string) => a.factors.filter((f) => f.status === status).map((f) => f.id);
const bucket = (a: Assessment, id: string) => a.allocation.buckets.find((b) => b.id === id)?.amount ?? 0;
const step = (a: Assessment, id: string) => {
  const found = a.explanation.nextSteps.find((s) => s.id === id);
  assert.ok(found, `expected next step ${id}, got ${a.explanation.nextSteps.map((s) => s.id).join(", ")}`);
  return found;
};

describe("readiness scenarios", () => {
  it("1. student with low income and no emergency savings", () => {
    const a = assessReadiness(
      profile({ monthlyIncome: 8000, incomeType: "allowance", essentialExpenses: 6000, discretionaryExpenses: 1000, liquidSavings: 0 }),
    );
    assert.equal(a.metrics.netCashFlow, 1000);
    assert.equal(a.metrics.coverageMonths, 0);
    assert.equal(a.metrics.emergencyTarget, 18000);
    assert.equal(a.metrics.safetyMargin, 200);
    assert.equal(a.metrics.allocatableCash, 800);
    assert.equal(a.outcome, "not-ready");
    assert.deepEqual(ids(a, "blocker"), ["emergency"]);
    assert.equal(a.allocation.investable, 0);
    assert.equal(bucket(a, "starter-buffer"), 800);
    assert.match(a.explanation.summary, /Less than one month/);
    assert.match(step(a, "starter-buffer").title, /₹6,000/);
    assert.match(step(a, "starter-buffer").detail, /₹800 a month.*8 months/);
  });

  it("2. intern with positive cash flow but limited savings", () => {
    const a = assessReadiness(
      profile({ monthlyIncome: 20000, incomeType: "stipend", incomeStability: "temporary", essentialExpenses: 12000, discretionaryExpenses: 3000, liquidSavings: 15000 }),
    );
    assert.equal(a.metrics.netCashFlow, 5000);
    assert.equal(a.metrics.coverageMonths, 1.25);
    assert.equal(a.metrics.targetMonths, 6);
    assert.equal(a.metrics.emergencyTarget, 72000);
    assert.equal(a.metrics.emergencyGap, 57000);
    assert.equal(a.outcome, "build-foundation");
    assert.deepEqual(ids(a, "gap"), ["emergency"]);
    assert.equal(a.allocation.investable, 0);
    assert.equal(bucket(a, "emergency-fund"), 4000);
    assert.match(a.explanation.summary, /₹57,000 to go/);
    assert.match(step(a, "emergency-fund").detail, /₹57,000 to go\. At ₹4,000 a month that takes about 15 months\./);
  });

  it("3. employee with stable income and manageable expenses", () => {
    const a = assessReadiness(
      profile({
        monthlyIncome: 40000,
        essentialExpenses: 18000,
        discretionaryExpenses: 7000,
        debts: [{ id: "e", kind: "education", monthlyPayment: 3000, outstanding: 100000, annualRate: 10 }],
        liquidSavings: 50000,
      }),
    );
    assert.equal(a.metrics.netCashFlow, 12000);
    assert.equal(a.metrics.essentialMonthlyCost, 21000);
    assert.equal(a.metrics.debtBurden, 0.075);
    assert.equal(a.metrics.emergencyTarget, 63000);
    assert.equal(a.metrics.emergencyGap, 13000);
    assert.equal(a.outcome, "build-foundation");
    assert.ok(ids(a, "ok").includes("debt-ok"));
    assert.match(step(a, "emergency-fund").detail, /₹13,000 to go\. At ₹9,600 a month that takes about 2 months\./);
  });

  it("4. high income with excessive debt", () => {
    const a = assessReadiness(
      profile({
        monthlyIncome: 200000,
        essentialExpenses: 50000,
        discretionaryExpenses: 30000,
        debts: [
          { id: "h", kind: "home", monthlyPayment: 60000, outstanding: null, annualRate: 8.5 },
          { id: "v", kind: "vehicle", monthlyPayment: 25000, outstanding: null, annualRate: 9.5 },
        ],
        liquidSavings: 1000000,
      }),
    );
    assert.equal(a.metrics.netCashFlow, 35000);
    assert.equal(a.metrics.debtBurden, 0.425);
    assert.equal(a.outcome, "not-ready");
    assert.deepEqual(ids(a, "blocker"), ["debt-burden"]);
    assert.equal(a.allocation.investable, 0);
    assert.match(a.explanation.summary, /42%/);
    assert.match(step(a, "reduce-repayments").detail, /under ₹80,000 a month, ₹5,000 less/);
  });

  it("5. negative cash flow", () => {
    const a = assessReadiness(
      profile({ monthlyIncome: 25000, essentialExpenses: 22000, discretionaryExpenses: 6000, liquidSavings: 30000 }),
    );
    assert.equal(a.metrics.netCashFlow, -3000);
    assert.equal(a.outcome, "not-ready");
    assert.ok(ids(a, "blocker").includes("cashflow"));
    assert.equal(a.allocation.investable, 0);
    assert.deepEqual(a.allocation.buckets, []);
    assert.match(a.explanation.summary, /gap of ₹3,000/);
    assert.match(step(a, "close-gap").detail, /Trimming at least ₹3,000 from your ₹6,000/);
  });

  it("6. substantial savings with a large expense coming", () => {
    const base = { monthlyIncome: 50000, essentialExpenses: 25000, discretionaryExpenses: 5000, liquidSavings: 300000 };
    assert.equal(assessReadiness(profile(base)).outcome, "ready-to-explore");
    const a = assessReadiness(
      profile({ ...base, upcomingExpenses: [{ id: "c", label: "Course fee", amount: 250000, monthsAway: 8, payFrom: "savings" }] }),
    );
    assert.equal(a.metrics.reservedFromSavings, 250000);
    assert.equal(a.metrics.emergencySavings, 50000);
    assert.equal(a.metrics.coverageMonths, 2);
    assert.equal(a.metrics.emergencyGap, 25000);
    assert.equal(a.outcome, "build-foundation");
    assert.equal(a.allocation.investable, 0);
    assert.match(a.factors.find((f) => f.id === "upcoming")!.observed, /₹2,50,000/);
    assert.match(step(a, "emergency-fund").detail, /₹25,000 to go\. At ₹16,000 a month that takes about 2 months\./);
  });

  it("7. unstable freelance income is planned on the lean month", () => {
    const base = {
      monthlyIncome: 60000,
      incomeType: "freelance" as const,
      incomeStability: "variable" as const,
      essentialExpenses: 22000,
      discretionaryExpenses: 5000,
      liquidSavings: 100000,
    };
    const lean = assessReadiness(profile({ ...base, lowestMonthlyIncome: 20000 }));
    assert.equal(lean.metrics.planningIncome, 20000);
    assert.equal(lean.metrics.netCashFlow, -7000);
    assert.equal(lean.metrics.emergencyTarget, 132000);
    assert.equal(lean.outcome, "not-ready");
    assert.ok(ids(lean, "caution").includes("income"));
    assert.ok(lean.explanation.assumptions.some((line) => /lowest recent month/.test(line)));
    step(lean, "close-gap");

    const unknownLow = assessReadiness(profile(base));
    assert.equal(unknownLow.metrics.planningIncome, 45000);
    assert.equal(unknownLow.metrics.netCashFlow, 18000);
    assert.ok(unknownLow.explanation.assumptions.some((line) => /average less 25%/.test(line)));
  });

  it("8. zero monthly income", () => {
    const a = assessReadiness(
      profile({ monthlyIncome: 0, essentialExpenses: 5000, discretionaryExpenses: 0, liquidSavings: 20000 }),
    );
    assert.equal(a.metrics.netCashFlow, -5000);
    assert.equal(a.metrics.debtBurden, null);
    assert.equal(a.metrics.coverageMonths, 4);
    assert.equal(a.outcome, "not-ready");
    assert.deepEqual(ids(a, "blocker"), ["income", "cashflow"]);
    assert.equal(a.allocation.investable, 0);
    assert.match(a.explanation.summary, /No income to plan with/);
    assert.match(step(a, "find-income").detail, /₹20,000/);
  });

  it("9. high-interest debt blocks investing even with a full emergency fund", () => {
    const a = assessReadiness(
      profile({
        monthlyIncome: 55000,
        essentialExpenses: 24000,
        discretionaryExpenses: 9000,
        debts: [{ id: "c", kind: "credit-card", monthlyPayment: 3000, outstanding: 40000, annualRate: 42 }],
        liquidSavings: 90000,
      }),
    );
    assert.equal(a.metrics.netCashFlow, 19000);
    assert.equal(a.metrics.emergencyTarget, 81000);
    assert.equal(a.metrics.emergencyGap, 0);
    assert.equal(a.metrics.highInterestDebts[0].monthlyInterest, 1400);
    assert.equal(a.outcome, "not-ready");
    assert.deepEqual(ids(a, "blocker"), ["high-interest-debt"]);
    assert.equal(bucket(a, "high-interest-debt"), 15200);
    assert.equal(a.allocation.investable, 0);
    assert.match(a.explanation.summary, /₹1,400 of interest/);
    assert.match(step(a, "repay-high-interest").detail, /up to ₹15,200 a month/);
  });

  it("10. sufficient reserves and positive cash flow", () => {
    const a = assessReadiness(profile());
    assert.equal(a.metrics.netCashFlow, 20000);
    assert.equal(a.metrics.emergencyTarget, 90000);
    assert.equal(a.metrics.safetyMargin, 4000);
    assert.equal(a.outcome, "ready-to-explore");
    assert.deepEqual(a.explanation.reasons, []);
    assert.equal(a.allocation.investable, 16000);
    assert.match(a.explanation.summary, /Up to ₹16,000 a month/);
    step(a, "keep-buffer-separate");
    step(a, "practise-first");
    assert.match(a.explanation.whatCouldChange[0], /above ₹10,000/);
    assert.match(a.explanation.whatCouldChange[1], /more than ₹20,000/);
  });
});
