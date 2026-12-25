"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoadingState, NeedsNumbers } from "@/components/PageStates";
import { useAppState, useMarkVisited } from "@/components/useAppState";
import { OUTCOME_LABELS } from "@/engine/explain";
import { formatMonths, percent } from "@/engine/format";
import type { Factor, FactorStatus, Outcome } from "@/engine/types";
import { assessState } from "@/lib/assessment";
import { recordEvent } from "@/lib/events";
import { monthKey, reviewFrom, upsertReview } from "@/lib/journey";
import { formatRupees } from "@/lib/money";
import { riskLevelLabel, scoreRisk } from "@/lib/risk";
import { goalFromDraft } from "@/lib/validation";

const OUTCOMES: Outcome[] = ["not-ready", "build-foundation", "ready-to-explore"];

const STATUS: Record<FactorStatus, { mark: string; word: string }> = {
  blocker: { mark: "!", word: "Deal with this first" },
  gap: { mark: "…", word: "Still to build" },
  caution: { mark: "i", word: "Keep in mind" },
  ok: { mark: "✓", word: "In place" },
};

function FactorList({ factors }: { factors: Factor[] }) {
  return (
    <ul className="factors">
      {factors.map((factor) => (
        <li key={factor.id} className="factor" data-factor={factor.id}>
          <span className={`status status-${factor.status}`} aria-hidden="true">
            {STATUS[factor.status].mark}
          </span>
          <div>
            <h3>{factor.title}</h3>
            <p className={`status-word text-${factor.status}`}>{STATUS[factor.status].word}</p>
          </div>
          <p>{factor.observed}</p>
          <p className="hint">Rule: {factor.rule}</p>
        </li>
      ))}
    </ul>
  );
}

export function DecideView() {
  const router = useRouter();
  const { loaded, state, update } = useAppState();
  useMarkVisited("decide", "assessment_viewed");

  if (!loaded) return <LoadingState />;
  const assessed = assessState(state);
  if (!assessed) return <NeedsNumbers title="Your readiness assessment" state={state} />;

  const { assessment } = assessed;
  const { explanation, outcome, metrics, allocation } = assessment;
  const comfort = scoreRisk(state.riskAnswers);
  const goal = goalFromDraft(state.goal);

  function record() {
    update((current) => ({
      ...current,
      reviews: upsertReview(current.reviews, reviewFrom(assessment, monthKey(new Date()), current.goalSaved)),
    }));
    recordEvent("review_recorded");
    router.push("/progress");
  }

  return (
    <div className="page">
      <section className="verdict" aria-labelledby="verdict-heading">
        <p>
          Your current assessment:{" "}
          <span className="verdict-label" data-testid="outcome">
            {OUTCOME_LABELS[outcome]}
          </span>
        </p>
        <h1 id="verdict-heading">{explanation.headline}</h1>
        <p>{explanation.summary}</p>
        <ol className="scale-track" aria-label="The three possible results">
          {OUTCOMES.map((item) => (
            <li key={item} aria-current={item === outcome ? "true" : undefined}>
              {OUTCOME_LABELS[item]}
            </li>
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="next-heading">
        <h2 id="next-heading">What to do next</h2>
        <ol className="numbered">
          {explanation.nextSteps.map((step) => (
            <li key={step.id} data-step={step.id}>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="why-heading">
        <h2 id="why-heading">Why this result</h2>
        <div className="figures">
          <div className="figure">
            <p>{metrics.netCashFlow < 0 ? "Short each month" : "Monthly surplus"}</p>
            <p className="figure-value">{formatRupees(Math.abs(metrics.netCashFlow))}</p>
          </div>
          <div className="figure">
            <p>Emergency cover</p>
            <p className="figure-value">
              {metrics.coverageMonths === null ? "Unknown" : formatMonths(metrics.coverageMonths)}
            </p>
          </div>
          <div className="figure">
            <p>Repayments as a share of income</p>
            <p className="figure-value">{metrics.debtBurden === null ? "No income" : percent(metrics.debtBurden)}</p>
          </div>
          <div className="figure figure-accent">
            <p>Free to invest each month</p>
            <p className="figure-value">{formatRupees(allocation.investable)}</p>
          </div>
        </div>
        <FactorList factors={[...explanation.reasons, ...explanation.cautions, ...explanation.strengths]} />
      </section>

      <section className="section" aria-labelledby="loss-heading">
        <h2 id="loss-heading">Two different questions about losses</h2>
        <div className="field-grid two">
          <div className="band">
            <h3>Could your finances take it?</h3>
            <p>
              <strong>
                {outcome === "not-ready"
                  ? "Not at the moment."
                  : outcome === "build-foundation"
                    ? "Only in part, for now."
                    : "Money beyond your emergency fund could."}
              </strong>
            </p>
            <p className="hint">
              This comes from your numbers, and it alone decides the result above.
              {goal?.horizon === "under-1-year"
                ? " Your goal is within a year, so that money should not be exposed to a fall."
                : ""}
            </p>
          </div>
          <div className="band">
            <h3>Would you be comfortable with it?</h3>
            <p>
              <strong>{comfort ? `${riskLevelLabel(comfort.level)} comfort.` : "Not answered."}</strong>
            </p>
            <p className="hint">
              {comfort
                ? "This comes from your answers. It never raises the amount or changes the result."
                : "Optional questions on the Understand step. They never change the result."}
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="change-heading">
        <h2 id="change-heading">What could change this result</h2>
        <ul className="bullets">
          {explanation.whatCouldChange.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="band" aria-labelledby="assumptions-heading">
        <h2 id="assumptions-heading">Assumptions used</h2>
        <ul className="bullets small">
          {explanation.assumptions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="small">
          Change the <Link href="/protect">emergency target</Link>, the{" "}
          <Link href="/plan">safety margin</Link> or <Link href="/understand">your numbers</Link>.
        </p>
        <h3>What this result cannot tell you</h3>
        <ul className="bullets small">
          {explanation.limitations.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <div className="actions actions-split">
        <Link className="btn btn-secondary" href="/decide/practice">
          Practise a hypothetical choice
        </Link>
        <button type="button" className="btn btn-primary" onClick={record}>
          Save this month’s review
        </button>
      </div>
    </div>
  );
}
