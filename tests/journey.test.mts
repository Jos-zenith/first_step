import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { personas } from "../src/data/personas.ts";
import { appendEvent, sanitizeEvents } from "../src/lib/events.ts";
import { assessState } from "../src/lib/assessment.ts";
import {
  CONFIDENCE_DROP_MESSAGE,
  confidenceNote,
  reviewFrom,
  stageStatus,
  summarizeFirewallSignals,
  upsertReview,
  whatYouLearned,
} from "../src/lib/journey.ts";
import { emptyState, stateFromPersona } from "../src/lib/storage.ts";

describe("journey and progress", () => {
  it("marks no stage done on an empty visit", () => {
    assert.ok(Object.values(stageStatus(emptyState())).every((done) => done === false));
    assert.match(whatYouLearned(emptyState()), /not complete/);
  });

  it("marks a stage only after it was seen with complete numbers", () => {
    const filled = stateFromPersona(personas[1]);
    assert.equal(stageStatus(filled).understand, true);
    assert.equal(stageStatus(filled).plan, false);
    assert.equal(stageStatus({ ...filled, visited: { ...filled.visited, plan: true } }).plan, true);
    assert.equal(stageStatus({ ...emptyState(), visited: { plan: true, simulate: true, protect: true, decide: true } }).plan, false);
  });

  it("keeps one review per month, in order", () => {
    const assessed = assessState(stateFromPersona(personas[3]))!;
    const december = reviewFrom(assessed.assessment, "2026-12", "");
    const november = reviewFrom(assessed.assessment, "2026-11", "5000");
    assert.equal(december.goalSaved, null);
    assert.equal(november.goalSaved, 5000);
    let reviews = upsertReview([], december);
    reviews = upsertReview(reviews, november);
    reviews = upsertReview(reviews, { ...december, investable: 100 });
    assert.deepEqual(reviews.map((r) => r.month), ["2026-11", "2026-12"]);
    assert.equal(reviews[1].investable, 100);
  });

  it("summarises pauses once each", () => {
    const lines = summarizeFirewallSignals(["not-ready", "concentration-a", "concentration-b", "risk-mismatch"]);
    assert.equal(lines.length, 3);
    assert.doesNotMatch(lines.join(" "), /safe/i);
  });

  it("treats lower confidence as a valid outcome", () => {
    assert.equal(confidenceNote(4, 2), CONFIDENCE_DROP_MESSAGE);
    assert.equal(confidenceNote(2, 4), null);
    assert.equal(confidenceNote(null, 4), null);
  });

  it("keeps the event log local, bounded and known", () => {
    const once = appendEvent([], "journey_completed", "2026-10-06T00:00:00.000Z");
    assert.equal(appendEvent(once, "journey_completed", "2026-10-06T00:00:05.000Z").length, 1);
    assert.deepEqual(
      sanitizeEvents([{ name: "plan_viewed", at: "2026-10-06T00:00:00.000Z" }, { name: "sent_home", at: "x" }]),
      [{ name: "plan_viewed", at: "2026-10-06T00:00:00.000Z" }],
    );
    const source = readFileSync(new URL("../src/lib/events.ts", import.meta.url), "utf8");
    assert.equal(source.includes("fetch("), false);
  });
});
