"use client";

import { useState } from "react";
import { LoadingState, NeedsNumbers } from "@/components/PageStates";
import { StageFooter } from "@/components/StageFooter";
import { useAppState, useMarkVisited } from "@/components/useAppState";
import { OUTCOME_LABELS } from "@/engine/explain";
import { formatMonths } from "@/engine/format";
import { runShock, shockValueLabel, SHOCKS, type ShockId } from "@/engine/scenarios";
import { assessState } from "@/lib/assessment";
import { formatRupees } from "@/lib/money";

const flow = (value: number) => (value < 0 ? `${formatRupees(-value)} short` : formatRupees(value));
const cover = (value: number | null) => (value === null ? "Not measurable" : formatMonths(value));

function Compare({
  title,
  before,
  after,
  format,
}: {
  title: string;
  before: number;
  after: number;
  format: (value: number) => string;
}) {
  const scale = Math.max(before, after, 0);
  const width = (value: number) => (scale > 0 ? `${(Math.max(value, 0) / scale) * 100}%` : "0%");
  return (
    <figure className="compare">
      <figcaption>
        <strong>{title}</strong>
      </figcaption>
      {[
        { key: "before", label: "Today", value: before },
        { key: "after", label: "After", value: after },
      ].map((row) => (
        <div key={row.key} className={`compare-row is-${row.key}`}>
          <span>{row.label}</span>
          <span className="compare-track" aria-hidden="true">
            {row.value > 0 ? <span style={{ width: width(row.value) }} /> : null}
          </span>
          <span className={`compare-value${row.value < 0 ? " is-negative" : ""}`}>{format(row.value)}</span>
        </div>
      ))}
    </figure>
  );
}

export function SimulateView() {
  const { loaded, state } = useAppState();
  const [shockId, setShockId] = useState<ShockId>("income-drop");
  const [values, setValues] = useState<Record<ShockId, number>>(
    () => Object.fromEntries(SHOCKS.map((shock) => [shock.id, shock.defaultValue])) as Record<ShockId, number>,
  );
  useMarkVisited("simulate", "simulation_started");

  if (!loaded) return <LoadingState />;
  const assessed = assessState(state);
  if (!assessed) return <NeedsNumbers title="Test your finances against a shock" state={state} />;

  const { profile, assumptions } = assessed;
  const shock = SHOCKS.find((item) => item.id === shockId) ?? SHOCKS[0];
  const result = runShock(profile, shock.id, values[shock.id], assumptions);
  const changed = result.outcomeBefore !== result.outcomeAfter;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Test your finances against a shock</h1>
        <p className="lede">
          Hypothetical what-ifs using your own numbers. They are not forecasts, and nothing you
          change here is saved.
        </p>
      </div>

      <section className="section" aria-label="Scenario">
        <fieldset className="choice-set">
          <legend>Choose a shock</legend>
          <div className="tabs">
            {SHOCKS.map((item) => (
              <label key={item.id}>
                <input
                  type="radio"
                  name="shock"
                  value={item.id}
                  checked={shockId === item.id}
                  onChange={() => setShockId(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="panel">
          <h2>{shock.question}</h2>
          <div className="field">
            <label htmlFor="shock-size">
              Size of the shock: <strong className="num">{shockValueLabel(shock, values[shock.id])}</strong>
            </label>
            <input
              id="shock-size"
              className="range"
              type="range"
              min={shock.min}
              max={shock.max}
              step={shock.step}
              value={values[shock.id]}
              aria-valuetext={shockValueLabel(shock, values[shock.id])}
              onChange={(event) =>
                setValues((current) => ({ ...current, [shock.id]: Number(event.target.value) }))
              }
            />
          </div>

          <p data-testid="shock-headline" aria-live="polite">
            <strong>{result.headline}</strong>
          </p>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Measure</span>
                  </th>
                  <th scope="col" className="num">
                    Today
                  </th>
                  <th scope="col" className="num">
                    After
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.impacts.map((impact) => (
                  <tr key={impact.label}>
                    <th scope="row">{impact.label}</th>
                    <td className="num">{impact.before}</td>
                    <td className="num">{impact.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {shock.id === "income-drop" || shock.id === "cost-rise" ? (
            <Compare title="Left over each month" before={result.cashFlowBefore} after={result.cashFlowAfter} format={flow} />
          ) : null}
          {(shock.id === "surprise-expense" || shock.id === "income-stop") &&
          result.coverBefore !== null &&
          result.coverAfter !== null ? (
            <Compare title="Emergency cover" before={result.coverBefore} after={result.coverAfter} format={cover} />
          ) : null}

          {shock.id === "market-fall" ? (
            <p className="callout">
              Your emergency cover does not move, because investments were never counted in it. That
              is why the emergency fund stays outside the market.
            </p>
          ) : null}
          {shock.id === "income-stop" ? (
            <p className="hint">
              Assumes other spending and SIPs pause, while essential costs, repayments and money for
              coming bills continue.
            </p>
          ) : null}

          <p className={`callout${changed ? " callout-warning" : ""}`}>
            {changed
              ? `Your result would move from “${OUTCOME_LABELS[result.outcomeBefore]}” to “${OUTCOME_LABELS[result.outcomeAfter]}”.`
              : `Your result would stay “${OUTCOME_LABELS[result.outcomeAfter]}”.`}
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="all-heading">
        <h2 id="all-heading">All five at a glance</h2>
        <div className="table-scroll">
          <table>
            <caption>Each at the size shown, one at a time.</caption>
            <thead>
              <tr>
                <th scope="col">Shock</th>
                <th scope="col">Result afterwards</th>
                <th scope="col" className="num">
                  Cover
                </th>
              </tr>
            </thead>
            <tbody>
              {SHOCKS.map((item) => {
                const row = runShock(profile, item.id, values[item.id], assumptions);
                return (
                  <tr key={item.id}>
                    <th scope="row">
                      {item.label}, {shockValueLabel(item, values[item.id])}
                    </th>
                    <td className={`text-${row.outcomeAfter}`}>{OUTCOME_LABELS[row.outcomeAfter]}</td>
                    <td className="num">{cover(row.coverAfter)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <StageFooter
        back={{ href: "/plan", label: "Back to the plan" }}
        next={{ href: "/protect", label: "Check my emergency fund" }}
      />
    </div>
  );
}
