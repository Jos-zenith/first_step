import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { scoreRisk, riskLevelForScore } from "../src/lib/risk.ts";

const lowAnswers = {
  "temporary-drop": "need-now",
  familiarity: "not-familiar",
  "longer-goal": "keep-savings",
};

describe("risk score", () => {
  it("maps the published bands", () => {
    assert.equal(riskLevelForScore(0), "low");
    assert.equal(riskLevelForScore(1), "low");
    assert.equal(riskLevelForScore(2), "moderate");
    assert.equal(riskLevelForScore(4), "moderate");
    assert.equal(riskLevelForScore(5), "high");
    assert.equal(riskLevelForScore(6), "high");
  });

  it("returns null until every question has a known answer", () => {
    assert.equal(scoreRisk({}), null);
    assert.equal(scoreRisk({ ...lowAnswers, familiarity: "missing" }), null);
  });

  it("explains a low score from the selected answers", () => {
    const profile = scoreRisk(lowAnswers);
    assert.ok(profile);
    assert.equal(profile.score, 0);
    assert.equal(profile.maxScore, 6);
    assert.equal(profile.level, "low");
    assert.equal(profile.factors.length, 3);
    assert.equal(profile.factors[0]?.answerLabel, "I would need that money immediately");
    assert.match(profile.summary, /0 out of 6/);
    assert.match(profile.bandRule, /0–1 is Low/);
  });

  it("scores the top of each answer as high", () => {
    const profile = scoreRisk({
      "temporary-drop": "continue-plan",
      familiarity: "familiar",
      "longer-goal": "stay-plan",
    });
    assert.ok(profile);
    assert.equal(profile.score, 6);
    assert.equal(profile.level, "high");
  });

  it("scores a middle combination as moderate", () => {
    const profile = scoreRisk({
      "temporary-drop": "uncomfortable-wait",
      familiarity: "somewhat",
      "longer-goal": "keep-savings",
    });
    assert.ok(profile);
    assert.equal(profile.score, 2);
    assert.equal(profile.level, "moderate");
  });
});
