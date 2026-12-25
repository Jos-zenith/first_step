import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runShock } from "../src/engine/scenarios.ts";
import { profile } from "./fixtures.mts";

describe("financial shocks", () => {
  it("income down 20%", () => {
    const r = runShock(profile(), "income-drop", 20);
    assert.equal(r.cashFlowAfter, 8000);
    assert.match(r.headline, /₹8,000 left each month, ₹12,000 less/);
    assert.equal(r.outcomeAfter, "ready-to-explore");
    assert.match(runShock(profile(), "income-drop", 40).headline, /₹4,000 short every month/);
  });

  it("a ₹10,000 surprise bill, and one larger than savings", () => {
    const r = runShock(profile(), "surprise-expense", 10000);
    assert.equal(r.coverAfter, 3);
    assert.equal(r.shortfall, 0);
    assert.equal(r.outcomeAfter, "ready-to-explore");
    assert.equal(runShock(profile(), "surprise-expense", 11000).outcomeAfter, "build-foundation");
    const big = runShock(profile({ liquidSavings: 4000 }), "surprise-expense", 10000);
    assert.equal(big.shortfall, 6000);
    assert.match(big.headline, /₹6,000 would have to be borrowed/);
  });

  it("markets down 15% leaves emergency cover unchanged", () => {
    const r = runShock(profile({ investmentsValue: 25000 }), "market-fall", 15);
    assert.match(r.headline, /worth ₹21,250, down ₹3,750/);
    assert.equal(r.coverBefore, r.coverAfter);
    assert.match(runShock(profile(), "market-fall", 15).headline, /nothing invested yet.*₹8,500/);
  });

  it("costs up 10%", () => {
    const r = runShock(profile(), "cost-rise", 10);
    assert.equal(r.cashFlowAfter, 16000);
    assert.equal(r.impacts.find((i) => i.label === "Emergency target")?.after, "₹99,000");
  });

  it("income stopping for a while", () => {
    const three = runShock(profile(), "income-stop", 3);
    assert.equal(three.shortfall, 0);
    assert.match(three.headline, /use ₹90,000 of savings and still have ₹10,000/);
    assert.equal(three.outcomeAfter, "not-ready");
    const six = runShock(profile(), "income-stop", 6);
    assert.equal(six.shortfall, 80000);
    assert.match(six.headline, /need ₹1,80,000.*3\.3 months.*₹80,000 uncovered/);
  });

  it("does not change the profile it was given", () => {
    const original = profile({ investmentsValue: 5000 });
    const copy = structuredClone(original);
    runShock(original, "cost-rise", 30);
    runShock(original, "income-stop", 6);
    assert.deepEqual(original, copy);
    assert.throws(() => runShock(original, "income-drop", -1));
  });
});
