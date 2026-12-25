import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { personas } from "../src/data/personas.ts";
import { assessState } from "../src/lib/assessment.ts";
import { emptyState, sanitizeState, stateFromPersona } from "../src/lib/storage.ts";

describe("saved state", () => {
  it("rejects an unknown version", () => {
    assert.equal(sanitizeState({ version: 9 }), null);
    assert.equal(sanitizeState(null), null);
  });

  it("carries a version 1 draft over without inventing the missing numbers", () => {
    const migrated = sanitizeState({
      version: 1,
      snapshot: { age: "23", monthlyIncome: "35000", essentialExpenses: "20000", liquidSavings: "40000" },
      goal: { type: "travel", targetAmount: "20000", horizon: "1-3-years" },
      riskAnswers: { "temporary-drop": "need-now", "need-money": "later" },
      wizardStep: 3,
      furthestStep: 3,
    });
    assert.ok(migrated);
    assert.equal(migrated.profile.monthlyIncome, "35000");
    assert.equal(migrated.profile.discretionaryExpenses, "");
    assert.equal(migrated.profile.hasDebts, "");
    assert.equal(migrated.goal.type, "travel");
    assert.deepEqual(migrated.riskAnswers, { "temporary-drop": "need-now" });
    assert.equal(migrated.wizardStep, 0);
    assert.equal(assessState(migrated), null);
  });

  it("drops values it does not recognise", () => {
    const cleaned = sanitizeState({
      version: 2,
      personaId: "missing",
      profile: { incomeType: "lottery", debts: [{ kind: "nope" }, 5], monthlyIncome: 40000 },
      settings: { targetMonths: 99, safetyMarginPercent: -1 },
      reviews: [{ month: "December" }, null],
      selectedOptionId: "not-real",
      confidenceNow: 9,
      savedSimulation: { optionId: "stability-bucket", amount: 0, allocationPercent: 40, comfort: "wait" },
    });
    assert.ok(cleaned);
    assert.equal(cleaned.personaId, null);
    assert.equal(cleaned.profile.incomeType, "");
    assert.equal(cleaned.profile.monthlyIncome, "");
    assert.equal(cleaned.profile.debts.length, 1);
    assert.equal(cleaned.profile.debts[0].kind, "");
    assert.deepEqual(cleaned.settings, { targetMonths: null, safetyMarginPercent: null, haircutPercent: null });
    assert.deepEqual(cleaned.reviews, []);
    assert.equal(cleaned.selectedOptionId, null);
    assert.equal(cleaned.confidenceNow, null);
    assert.equal(cleaned.savedSimulation, null);
  });

  it("round-trips a saved state", () => {
    for (const persona of personas) {
      const state = stateFromPersona(persona);
      assert.deepEqual(sanitizeState(JSON.parse(JSON.stringify(state))), state, persona.id);
      assert.ok(assessState(state), persona.id);
    }
  });

  it("gives the demo personas the intended spread of results", () => {
    const outcomes = Object.fromEntries(
      personas.map((p) => [p.id, assessState(stateFromPersona(p))?.assessment.outcome]),
    );
    assert.deepEqual(outcomes, {
      student: "not-ready",
      intern: "build-foundation",
      "first-job": "build-foundation",
      "higher-income": "ready-to-explore",
      freelancer: "not-ready",
      "card-balance": "not-ready",
    });
    assert.equal(assessState(emptyState()), null);
  });
});
