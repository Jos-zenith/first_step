import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { personas } from "../src/data/personas.ts";
import {
  draftFromProfile,
  emptyProfileDraft,
  incompleteSections,
  profileFromDraft,
  profileWarnings,
  validateSection,
  type ProfileDraft,
} from "../src/engine/validation.ts";
import { formatRupees } from "../src/lib/money.ts";
import { goalFromDraft, validateGoalFields, validateRiskAnswers } from "../src/lib/validation.ts";

const complete = (): ProfileDraft => draftFromProfile(personas[3].profile);

describe("input validation", () => {
  it("never reads a blank as zero", () => {
    assert.deepEqual(incompleteSections(emptyProfileDraft()), ["income", "spending", "debts", "savings"]);
    assert.equal(profileFromDraft({ ...complete(), discretionaryExpenses: "" }), null);
    assert.equal(profileFromDraft({ ...complete(), monthlyInvesting: " " }), null);
    assert.equal(profileFromDraft({ ...complete(), hasDebts: "" }), null);
    assert.ok(profileFromDraft({ ...complete(), discretionaryExpenses: "0" }));
  });

  it("rejects negatives, decimals and amounts above the limits", () => {
    const errors = validateSection({ ...complete(), monthlyIncome: "-5" }, "income");
    assert.match(errors.monthlyIncome, /negative/);
    assert.ok(validateSection({ ...complete(), essentialExpenses: "10.5" }, "spending").essentialExpenses);
    assert.ok(validateSection({ ...complete(), liquidSavings: "50000001" }, "savings").liquidSavings);
    assert.equal(profileFromDraft({ ...complete(), monthlyIncome: "1,00,000" })?.monthlyIncome, 100000);
  });

  it("checks debts, including a loan not yet being repaid", () => {
    const draft = (debt: Partial<ProfileDraft["debts"][number]>): ProfileDraft => ({
      ...complete(),
      hasDebts: "yes",
      debts: [{ id: "d", kind: "education", monthlyPayment: "0", outstanding: "", annualRate: "", ...debt }],
    });
    assert.ok(validateSection(draft({}), "debts")["debt-0-outstanding"]);
    assert.deepEqual(validateSection(draft({ outstanding: "200000" }), "debts"), {});
    assert.ok(validateSection(draft({ outstanding: "1", annualRate: "101" }), "debts")["debt-0-annualRate"]);
    assert.ok(validateSection(draft({ kind: "" }), "debts")["debt-0-kind"]);
    assert.equal(profileFromDraft(draft({ outstanding: "200000", annualRate: "10.5" }))?.debts[0].annualRate, 10.5);
    assert.ok(validateSection({ ...complete(), hasDebts: "yes", debts: [] }, "debts").hasDebts);
  });

  it("checks upcoming expenses and variable income", () => {
    const due = { ...complete(), hasUpcoming: "yes" as const, upcoming: [{ id: "u", label: "", amount: "0", monthsAway: "0", payFrom: "savings" as const }] };
    const errors = validateSection(due, "savings");
    assert.ok(errors["upcoming-0-label"] && errors["upcoming-0-amount"] && errors["upcoming-0-monthsAway"]);
    const variable = { ...complete(), incomeStability: "variable" as const, lowestMonthlyIncome: "90000" };
    assert.ok(validateSection(variable, "income").lowestMonthlyIncome);
  });

  it("warns about inconsistent entries without blocking them", () => {
    const over = { ...complete(), essentialExpenses: "90000" };
    assert.equal(validateSection(over, "spending").essentialExpenses, undefined);
    assert.match(profileWarnings(over, "spending")[0], /higher than your ₹60,000/);
    assert.match(profileWarnings({ ...complete(), essentialExpenses: "0" }, "spending")[0], /cannot be measured/);
    assert.match(profileWarnings({ ...complete(), liquidSavings: "40000000" }, "savings")[0], /five years/);
    assert.match(profileWarnings({ ...complete(), monthlyIncome: "0" }, "income")[0], /not be suggested/);
  });

  it("round-trips every demo persona", () => {
    for (const persona of personas) {
      assert.deepEqual(profileFromDraft(draftFromProfile(persona.profile)), persona.profile, persona.id);
    }
  });

  it("requires a goal, a whole-rupee target and a horizon", () => {
    const errors = validateGoalFields({ type: null, targetAmount: "0", horizon: null });
    assert.ok(errors.type && errors.targetAmount && errors.horizon);
    assert.equal(goalFromDraft({ type: "travel", targetAmount: "45000", horizon: "1-3-years" })?.targetAmount, 45000);
  });

  it("requires an answer for every comfort question", () => {
    assert.equal(Object.keys(validateRiskAnswers({ "temporary-drop": "need-now" })).length, 2);
  });

  it("formats rupees for India", () => {
    assert.match(formatRupees(100000), /₹1,00,000/);
  });
});
