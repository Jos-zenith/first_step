"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { ExplainToggle } from "@/components/ExplainToggle";
import { LoadingState, NeedsNumbers } from "@/components/PageStates";
import { TextField } from "@/components/TextField";
import { useAppState } from "@/components/useAppState";
import { investmentOptions } from "@/data/investmentOptions";
import { OUTCOME_LABELS } from "@/engine/explain";
import { assessState } from "@/lib/assessment";
import { recordEvent } from "@/lib/events";
import { evaluateFirewall } from "@/lib/firewall";
import { formatRupees, parseWholeNumber } from "@/lib/money";
import { riskLevelLabel, scoreRisk } from "@/lib/risk";
import {
  ABOVE_SURPLUS_MESSAGE,
  allocatedAmount,
  amountExceedsSurplus,
  COMFORT_CONFLICT_MESSAGE,
  comfortConflicts,
  completedSavedSimulation,
  FIREWALL_CLEAR_MESSAGE,
  firewallInputForSimulation,
  lowerConcentrationScenario,
  MISSING_CONTEXT_MESSAGE,
  parseSimulationAmount,
  scenarioCardsVisible,
  SIMULATION_AMOUNT_MAX,
  SIMULATION_DISCLAIMER,
  simulationSaveRefusal,
  simulationSliderMax,
  ZERO_AMOUNT_MESSAGE,
} from "@/lib/simulationSession";
import { illustrateDownsideScenarios } from "@/lib/simulator";
import { goalFromDraft } from "@/lib/validation";
import type { AppState, FirewallSignal, ScenarioComfort } from "@/types";

const COMFORT_OPTIONS: { id: ScenarioComfort; label: string }[] = [
  { id: "exit", label: "I would need to exit" },
  { id: "wait", label: "I would be uncomfortable but wait" },
  { id: "stay", label: "I could stay with my plan" },
];

function controlForSignal(id: string): string {
  if (id.startsWith("concentration") || id.startsWith("non-diversified")) return "allocation-percent";
  if (id === "buffer-mismatch" || id === "above-affordable") return "simulation-amount";
  return "simulation-option";
}

function amountProblem(raw: string): string | undefined {
  if (raw.trim() === "") return undefined;
  if (raw.includes("-")) return "Amounts cannot be negative.";
  const value = parseWholeNumber(raw);
  if (value === null) return "Use digits only, in whole rupees.";
  if (value > SIMULATION_AMOUNT_MAX) return `Enter an amount up to ${formatRupees(SIMULATION_AMOUNT_MAX)}.`;
  return undefined;
}

export function PracticeView() {
  const { loaded, state, update } = useAppState();
  const [formError, setFormError] = useState<string | null>(null);

  const assessed = loaded ? assessState(state) : null;
  const amount = parseSimulationAmount(state.simulationAmount);
  const share = state.allocationPercent ?? 0;
  const option = investmentOptions.find((item) => item.id === state.selectedOptionId) ?? null;
  const goal = goalFromDraft(state.goal);
  const comfortProfile = scoreRisk(state.riskAnswers);

  const signals: FirewallSignal[] =
    assessed && option && amount !== null && amount > 0 && share > 0
      ? evaluateFirewall(
          firewallInputForSimulation({
            optionId: option.id,
            percent: share,
            riskLevel: comfortProfile?.level ?? null,
            horizon: goal?.horizon ?? null,
            emergencyCoverageMonths: assessed.assessment.metrics.coverageMonths,
            essentialExpenses: assessed.assessment.metrics.essentialMonthlyCost,
            readiness: {
              outcome: assessed.assessment.outcome,
              investableMonthly: assessed.assessment.allocation.investable,
              amount,
            },
          }),
        )
      : [];

  const scenarios = scenarioCardsVisible(amount, state.allocationPercent)
    ? illustrateDownsideScenarios(allocatedAmount(amount ?? 0, share))
    : [];

  const started = scenarios.length > 0;
  const paused = signals.length > 0;
  useEffect(() => {
    if (started) recordEvent("simulation_started");
    if (paused) recordEvent("firewall_triggered");
  }, [started, paused]);

  if (!loaded) return <LoadingState />;
  if (!assessed) return <NeedsNumbers title="Practise a choice" state={state} />;

  const { metrics, allocation, outcome } = assessed.assessment;
  const surplus = Math.max(metrics.netCashFlow, 0);
  const amountError = amountProblem(state.simulationAmount);
  const sliderMax = simulationSliderMax(allocation.investable, amount);
  const comparison = amount !== null && paused ? lowerConcentrationScenario(amount, share, signals) : null;
  const conflict =
    state.scenarioComfort !== null &&
    comfortConflicts(state.riskAnswers["temporary-drop"], state.scenarioComfort);
  const saved = state.savedSimulation;

  /** Changing the choice withdraws an earlier acknowledgement and "continue". */
  function change(patch: Partial<AppState>) {
    setFormError(null);
    update((current) => ({ ...current, ...patch, scenarioAcknowledged: false, firewallChoice: null }));
  }

  function focus(id: string) {
    document.getElementById(id)?.focus();
  }

  function refuse(message: string, id: string) {
    setFormError(message);
    focus(id);
  }

  function saveDecision() {
    if (!option) return refuse("Choose an option before saving.", "simulation-option");
    if (amount === null || amountError) return refuse("Enter a whole-rupee amount before saving.", "simulation-amount");
    if (amount === 0) return refuse(ZERO_AMOUNT_MESSAGE, "simulation-amount");
    const percent = state.allocationPercent;
    if (percent === null) return refuse("Set the share for this option before saving.", "allocation-percent");
    const refusal = simulationSaveRefusal({
      amount,
      allocationPercent: percent,
      hasGoal: Boolean(goal),
      hasRiskProfile: Boolean(comfortProfile),
    });
    if (refusal) return refuse(refusal.message, refusal.focusId);
    const comfort = state.scenarioComfort;
    if (!comfort) return refuse("Say how this would feel before saving.", "scenario-comfort");
    if (paused && state.firewallChoice !== "continue") {
      return refuse("Choose “Adjust my choice” or “Continue with this practice” first.", "firewall-actions");
    }
    if (!state.scenarioAcknowledged) return refuse("Tick the acknowledgement before saving.", "scenario-acknowledgement");
    const nextSaved = completedSavedSimulation({
      optionId: option.id,
      amount,
      allocationPercent: percent,
      hasGoal: true,
      hasRiskProfile: true,
      comfort,
      acknowledged: true,
      firewallSignalIds: signals.map((signal) => signal.id),
      firewallChoice: state.firewallChoice,
    });
    if (!nextSaved) return;
    setFormError(null);
    recordEvent("simulation_saved");
    update((current) => ({ ...current, savedSimulation: nextSaved }));
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Practise a choice</h1>
        <p className="lede">
          Nothing is bought or sold. The four options are fictional, and no real money moves.
        </p>
      </div>

      {outcome !== "ready-to-explore" ? (
        <div className="callout callout-warning">
          <p>
            <strong>Your assessment says “{OUTCOME_LABELS[outcome]}”.</strong> Use this to learn what a
            fall looks like, not to plan a purchase.
          </p>
          <p>
            <Link href="/decide">See what to do first</Link>
          </p>
        </div>
      ) : (
        <p className="callout callout-success">
          Your cash flow supports up to {formatRupees(allocation.investable)} of new investing a month.
          That is a limit, not a suggestion.
        </p>
      )}

      <section className="section" id="simulation-option" tabIndex={-1} aria-label="Option">
        <ChoiceGroup
          id="simulation-option-choices"
          name="simulation-option"
          legend="Which fictional option?"
          value={state.selectedOptionId}
          options={investmentOptions.map((item) => ({
            id: item.id,
            label: item.name,
            description: `${riskLevelLabel(item.risk)} risk, ${item.diversified ? "diversified" : "not diversified"}. ${item.illustrates}`,
          }))}
          onChange={(id) => change({ selectedOptionId: id })}
        />
        {option ? (
          <ExplainToggle label="What could go wrong?">
            <p className="callout">{option.whatCouldGoWrong}</p>
          </ExplainToggle>
        ) : null}
      </section>

      <section className="panel" aria-labelledby="amount-heading">
        <h2 id="amount-heading">How much, hypothetically?</h2>
        <TextField
          id="simulation-amount"
          label="Amount"
          hint="Whole rupees. Nothing is suggested for you."
          prefix="₹"
          value={state.simulationAmount}
          error={amountError}
          onChange={(value) => change({ simulationAmount: value })}
        />
        {sliderMax > 0 ? (
          <div className="field">
            <label htmlFor="simulation-amount-range">Slide up to {formatRupees(sliderMax)}</label>
            <input
              id="simulation-amount-range"
              className="range"
              type="range"
              min={0}
              max={sliderMax}
              value={Math.min(amount ?? 0, sliderMax)}
              onChange={(event) => change({ simulationAmount: event.target.value })}
            />
          </div>
        ) : null}
        {!amountError && amount !== null && amountExceedsSurplus(amount, surplus) ? (
          <p className="callout callout-warning" role="status">
            {ABOVE_SURPLUS_MESSAGE} You can change the amount.
          </p>
        ) : null}
        <div className="field">
          <label htmlFor="allocation-percent">
            Share of it in this option: <strong className="num">{share}%</strong>
          </label>
          <input
            id="allocation-percent"
            className="range"
            type="range"
            min={0}
            max={100}
            value={share}
            onChange={(event) => change({ allocationPercent: Number(event.target.value) })}
          />
        </div>
      </section>

      <section className="section" aria-labelledby="drops-heading">
        <h2 id="drops-heading">If it fell</h2>
        <p className="hint">{SIMULATION_DISCLAIMER}</p>
        {scenarios.length === 0 ? (
          <p>Enter an amount and a share above 0% to see the fall in rupees.</p>
        ) : (
          <div className="stack">
            {scenarios.map((scenario) => (
              <figure className="compare" key={scenario.id}>
                <figcaption>
                  If {formatRupees(scenario.startingAmount)} temporarily fell{" "}
                  {Math.abs(scenario.changePercent)}%, the value would be {formatRupees(scenario.scenarioValue)}.
                </figcaption>
                {[
                  { key: "before", label: "Start", value: scenario.startingAmount },
                  { key: "after", label: "After", value: scenario.scenarioValue },
                ].map((row) => (
                  <div key={row.key} className={`compare-row is-${row.key}`}>
                    <span>{row.label}</span>
                    <span className="compare-track" aria-hidden="true">
                      <span
                        style={{
                          width: `${scenario.startingAmount === 0 ? 0 : (row.value / scenario.startingAmount) * 100}%`,
                        }}
                      />
                    </span>
                    <span className="compare-value">{formatRupees(row.value)}</span>
                  </div>
                ))}
              </figure>
            ))}
          </div>
        )}
      </section>

      <section className="section" id="scenario-comfort-section">
        <ChoiceGroup
          id="scenario-comfort"
          name="scenario-comfort"
          legend="If this happened for a while, how would you feel?"
          value={state.scenarioComfort}
          options={COMFORT_OPTIONS}
          onChange={(id) => change({ scenarioComfort: id as ScenarioComfort })}
        />
        {conflict ? <p className="callout">{COMFORT_CONFLICT_MESSAGE}</p> : null}
      </section>

      <section className="section" aria-labelledby="firewall-heading">
        <h2 id="firewall-heading">FOMO Firewall</h2>
        {!option || amount === null || amount <= 0 || share <= 0 ? (
          <p className="callout">
            Pause checks run once there is an option, an amount and a share. They never block you.
          </p>
        ) : signals.length === 0 ? (
          <p className="callout callout-success">{FIREWALL_CLEAR_MESSAGE}</p>
        ) : (
          <div className="panel">
            <h3>Pause before you continue</h3>
            {signals.map((signal) => (
              <div className="stack-tight summary-block" key={signal.id} data-signal={signal.id}>
                <p>
                  <strong>{signal.title}</strong>
                </p>
                <p>{signal.reason}</p>
                <ExplainToggle label="Why am I seeing this?">
                  <p className="callout">{signal.explanation}</p>
                </ExplainToggle>
                <p className="hint">{signal.possibleAdjustment}</p>
              </div>
            ))}
            {comparison ? (
              <p>
                For comparison, at {comparison.percent}% the same 20% fall would start from{" "}
                {formatRupees(comparison.scenario.startingAmount)} and end at{" "}
                {formatRupees(comparison.scenario.scenarioValue)}.
              </p>
            ) : null}
            <div className="actions" id="firewall-actions" tabIndex={-1}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  change({});
                  update((current) => ({ ...current, firewallChoice: "adjust" }));
                  focus(controlForSignal(signals[0].id));
                }}
              >
                Adjust my choice
              </button>
              <button
                type="button"
                className="btn btn-primary"
                aria-pressed={state.firewallChoice === "continue"}
                onClick={() => {
                  update((current) => ({ ...current, firewallChoice: "continue" }));
                  focus("scenario-acknowledgement");
                }}
              >
                Continue with this practice
              </button>
            </div>
          </div>
        )}
        {!goal || !comfortProfile ? (
          <p className="hint">
            The goal-horizon and comfort checks, and saving, need a goal and comfort answers.
          </p>
        ) : null}
      </section>

      <section className="section" aria-labelledby="save-heading">
        <h2 id="save-heading">Save this practice</h2>
        {!goal || !comfortProfile ? (
          <div className="callout">
            <p>{MISSING_CONTEXT_MESSAGE}</p>
            <p>
              <Link
                id="starter-flow-link"
                href="/understand"
                onClick={() => update((current) => ({ ...current, wizardStep: 4, furthestStep: Math.max(current.furthestStep, 4) }))}
              >
                Add them now
              </Link>
            </p>
          </div>
        ) : null}
        <label className="choice" htmlFor="scenario-acknowledgement">
          <input
            id="scenario-acknowledgement"
            type="checkbox"
            checked={state.scenarioAcknowledged}
            onChange={(event) => {
              setFormError(null);
              update((current) => ({ ...current, scenarioAcknowledged: event.target.checked }));
            }}
          />
          <span>I understand this is an illustrative scenario and not a return forecast.</span>
        </label>
        {formError ? (
          <p className="field-error" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="actions actions-split">
          <Link className="btn btn-quiet" href="/decide">
            Back to my assessment
          </Link>
          <button className="btn btn-primary" type="button" onClick={saveDecision}>
            Save this practice choice
          </button>
        </div>
        {saved ? (
          <p className="callout callout-success" role="status">
            Saved practice: {investmentOptions.find((item) => item.id === saved.optionId)?.name},{" "}
            {formatRupees(saved.amount)}, {saved.allocationPercent}% share.
            {saved.firewallSignalIds.length > 0
              ? ` Pauses recorded: ${saved.firewallSignalIds.length}.`
              : " No pause was recorded."}
          </p>
        ) : null}
      </section>
    </div>
  );
}
