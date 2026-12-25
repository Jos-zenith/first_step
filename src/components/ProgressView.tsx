"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Meter } from "@/components/Meter";
import { LoadingState } from "@/components/PageStates";
import { TextField } from "@/components/TextField";
import { useAppState } from "@/components/useAppState";
import { goalTitle, horizonLabel } from "@/data/goals";
import { getInvestmentOption } from "@/data/investmentOptions";
import { learningCards } from "@/data/learningCards";
import { OUTCOME_LABELS } from "@/engine/explain";
import { formatMonths } from "@/engine/format";
import { assessState } from "@/lib/assessment";
import { loadPrototypeEvents, recordEvent } from "@/lib/events";
import {
  confidenceNote,
  monthKey,
  monthLabel,
  reviewFrom,
  stageStatus,
  STAGES,
  summarizeFirewallSignals,
  upsertReview,
  whatYouLearned,
  whyLearningMattered,
} from "@/lib/journey";
import { formatRupees, parseWholeNumber } from "@/lib/money";
import { resetStore } from "@/lib/storage";
import { goalFromDraft } from "@/lib/validation";
import type { MonthlyReview } from "@/types";

const noSubscription = () => () => {};
const wantsEventLog = () => new URLSearchParams(window.location.search).get("events") === "1";

function SavingsChart({ reviews, target }: { reviews: MonthlyReview[]; target: number }) {
  const [active, setActive] = useState<number | null>(null);
  const recent = reviews.slice(-12);
  const scale = Math.max(target, ...recent.map((review) => review.emergencySavings), 1) * 1.08;
  const shown = recent[active ?? recent.length - 1];

  return (
    <figure className="stack-tight">
      <figcaption>
        <strong>Emergency savings at each review</strong>
        <span className="hint"> The dashed line is today’s target, {formatRupees(target)}.</span>
      </figcaption>
      <p className="chart-readout num" aria-live="polite">
        {monthLabel(shown.month)}: {formatRupees(shown.emergencySavings)}
      </p>
      <div className="columns-chart">
        {target > 0 ? <span className="chart-target" style={{ bottom: `${(target / scale) * 100}%` }} /> : null}
        {recent.map((review, index) => (
          <button
            key={review.month}
            type="button"
            aria-label={`${monthLabel(review.month)}: ${formatRupees(review.emergencySavings)}`}
            onPointerEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onClick={() => setActive(index)}
          >
            <span style={{ height: `${(review.emergencySavings / scale) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="hint num">
        {monthLabel(recent[0].month)} to {monthLabel(recent[recent.length - 1].month)}, scale from ₹0.
      </p>
    </figure>
  );
}

export function ProgressView() {
  const { loaded, state, update } = useAppState();
  const [confirmReset, setConfirmReset] = useState(false);
  const showLog = useSyncExternalStore(noSubscription, wantsEventLog, () => false);

  if (!loaded) return <LoadingState />;

  const assessed = assessState(state);
  const stages = stageStatus(state);
  const goal = goalFromDraft(state.goal);
  const goalSaved = parseWholeNumber(state.goalSaved);
  const saved = state.savedSimulation;
  const reviews = state.reviews;
  const latest = reviews[reviews.length - 1];
  const previous = reviews[reviews.length - 2];
  const thisMonth = monthKey(new Date());
  const note = confidenceNote(state.confidenceBaseline, state.confidenceNow);

  function record() {
    if (!assessed) return;
    update((current) => ({
      ...current,
      reviews: upsertReview(current.reviews, reviewFrom(assessed.assessment, thisMonth, current.goalSaved)),
    }));
    recordEvent("review_recorded");
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Your progress</h1>
        <p className="lede">Saved on this device only. There are no streaks and no scores to chase.</p>
      </div>

      <section className="section" aria-labelledby="journey-heading">
        <h2 id="journey-heading">The six steps</h2>
        <ul className="factors">
          {STAGES.map((stage) => (
            <li key={stage.id} className="factor">
              <span className={`status ${stages[stage.id] ? "status-ok" : "status-caution"}`} aria-hidden="true">
                {stages[stage.id] ? "✓" : "·"}
              </span>
              <p>
                <Link href={stage.href}>{stage.label}</Link>: {stages[stage.id] ? "done" : "not yet"}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" aria-labelledby="review-heading">
        <h2 id="review-heading">Monthly review</h2>
        {assessed ? (
          <div className="panel">
            <p>
              Bring <Link href="/understand">your numbers</Link> up to date, then save this month. Saving
              again in the same month replaces it.
            </p>
            {goal ? (
              <TextField
                id="goalSaved"
                label="Set aside for your goal so far (optional)"
                hint="For tracking only. It should already be part of your liquid savings."
                prefix="₹"
                value={state.goalSaved}
                onChange={(value) =>
                  update((current) => ({ ...current, goalSaved: value.replace(/[^\d]/g, "").slice(0, 7) }))
                }
              />
            ) : null}
            <div>
              <button type="button" className="btn btn-primary" onClick={record}>
                Save {monthLabel(thisMonth)} review
              </button>
            </div>
          </div>
        ) : (
          <div className="panel">
            <p>Reviews start once your numbers are complete.</p>
            <div>
              <Link className="btn btn-primary" href="/understand">
                Add my numbers
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="history-heading">
        <h2 id="history-heading">Readiness history</h2>
        {reviews.length === 0 ? (
          <p className="callout">No reviews yet. Your first saved month will appear here.</p>
        ) : (
          <>
            {previous && latest ? (
              <p>
                Since {monthLabel(previous.month)}, emergency savings{" "}
                {latest.emergencySavings === previous.emergencySavings
                  ? "are unchanged."
                  : `${latest.emergencySavings > previous.emergencySavings ? "rose" : "fell"} by ${formatRupees(Math.abs(latest.emergencySavings - previous.emergencySavings))}.`}
              </p>
            ) : null}
            {reviews.length >= 2 ? <SavingsChart reviews={reviews} target={latest.emergencyTarget} /> : null}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Result</th>
                    <th scope="col" className="num">
                      Cover
                    </th>
                    <th scope="col" className="num">
                      Free to invest
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...reviews].reverse().map((review) => (
                    <tr key={review.month}>
                      <th scope="row">{monthLabel(review.month)}</th>
                      <td className={`text-${review.outcome}`}>{OUTCOME_LABELS[review.outcome]}</td>
                      <td className="num">
                        {review.coverageMonths === null ? "Unknown" : formatMonths(review.coverageMonths)}
                      </td>
                      <td className="num">{formatRupees(review.investable)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {assessed && assessed.assessment.metrics.emergencyTarget > 0 ? (
        <section className="section" aria-labelledby="funds-heading">
          <h2 id="funds-heading">Where you stand now</h2>
          <Meter
            label="Emergency fund"
            value={`${formatRupees(assessed.assessment.metrics.emergencySavings)} of ${formatRupees(assessed.assessment.metrics.emergencyTarget)}`}
            percent={
              (assessed.assessment.metrics.emergencySavings / assessed.assessment.metrics.emergencyTarget) * 100
            }
          />
          {goal ? (
            <Meter
              label={`Goal: ${goalTitle(goal.type)}`}
              value={`${formatRupees(goalSaved ?? 0)} of ${formatRupees(goal.targetAmount)}`}
              percent={((goalSaved ?? 0) / goal.targetAmount) * 100}
              detail={`${horizonLabel(goal.horizon)}.${goalSaved === null ? " Nothing recorded as set aside yet." : ""}`}
            />
          ) : (
            <p className="hint">
              No goal yet. You can add one on the <Link href="/understand">Understand</Link> step.
            </p>
          )}
        </section>
      ) : null}

      <section className="section" aria-labelledby="summary-heading">
        <h2 id="summary-heading">What you learned</h2>
        <p>{whatYouLearned(state)}</p>
        {saved ? (
          <div className="band">
            <h3>Your practice choice</h3>
            <p>
              {getInvestmentOption(saved.optionId)?.name}, {formatRupees(saved.amount)},{" "}
              {saved.allocationPercent}% share. Hypothetical only.
            </p>
            {saved.firewallSignalIds.length > 0 ? (
              <ul className="bullets small">
                {summarizeFirewallSignals(saved.firewallSignalIds).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="small">No pause was recorded.</p>
            )}
          </div>
        ) : null}
        <ul className="factors">
          {learningCards.map((card) => (
            <li key={card.id} className="summary-block">
              <h3>{card.title}</h3>
              <p>{card.definition}</p>
              <p className="hint">For you: {whyLearningMattered(card.id, state)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" aria-labelledby="confidence-heading">
        <h2 id="confidence-heading">Confidence</h2>
        <p>
          Before: {state.confidenceBaseline === null ? "not saved" : `${state.confidenceBaseline}/5`}. Now:{" "}
          {state.confidenceNow === null ? "not saved" : `${state.confidenceNow}/5`}.
        </p>
        {note ? <p className="callout">{note}</p> : null}
        <ChoiceGroup
          id="confidence-now"
          name="confidence-now"
          layout="scale"
          legend="How confident do you now feel about understanding a first investment?"
          hint="1 is not at all, 5 is very. Any answer is fine."
          value={state.confidenceNow === null ? null : String(state.confidenceNow)}
          options={[1, 2, 3, 4, 5].map((score) => ({ id: String(score), label: String(score) }))}
          onChange={(id) => update((current) => ({ ...current, confidenceNow: Number(id) }))}
        />
      </section>

      <div>
        <button type="button" className="btn btn-quiet" onClick={() => setConfirmReset(true)}>
          Start over
        </button>
      </div>
      <ConfirmDialog
        open={confirmReset}
        title="Clear everything?"
        body="This removes your numbers, reviews, practice choice and local event log from this browser."
        confirmLabel="Clear saved answers"
        cancelLabel="Keep them"
        onConfirm={() => {
          resetStore();
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />

      {showLog ? <EventLog /> : null}
    </div>
  );
}

function EventLog() {
  const events = loadPrototypeEvents();
  return (
    <section className="band" aria-labelledby="events-heading">
      <h2 id="events-heading">Local event log (demo only)</h2>
      {events.length === 0 ? (
        <p>No events yet. They stay in this browser.</p>
      ) : (
        <ul className="bullets small">
          {events.map((event, index) => (
            <li key={`${event.name}-${event.at}-${index}`}>
              {event.name}, {event.at}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
