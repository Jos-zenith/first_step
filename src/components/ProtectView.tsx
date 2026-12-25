"use client";

import { Meter } from "@/components/Meter";
import { LoadingState, NeedsNumbers } from "@/components/PageStates";
import { StageFooter } from "@/components/StageFooter";
import { TextField } from "@/components/TextField";
import { useAppState, useMarkVisited } from "@/components/useAppState";
import { monthsToReach } from "@/engine/calculations";
import { ASSUMPTION_RATIONALE, DEFAULT_ASSUMPTIONS, TARGET_MONTHS_LIMITS } from "@/engine/config";
import { formatMonths } from "@/engine/format";
import { assessState } from "@/lib/assessment";
import { formatRupees, parseWholeNumber } from "@/lib/money";

function monthFromNow(months: number): string {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(date);
}

export function ProtectView() {
  const { loaded, state, update } = useAppState();
  useMarkVisited("protect");

  if (!loaded) return <LoadingState />;
  const assessed = assessState(state);
  if (!assessed) return <NeedsNumbers title="Your emergency fund" state={state} />;

  const { assessment, assumptions, profile } = assessed;
  const { metrics, allocation } = assessment;
  const defaultMonths = DEFAULT_ASSUMPTIONS.targetMonthsByStability[profile.incomeStability];
  const suggested = metrics.allocatableCash;
  const typed = parseWholeNumber(state.contribution);
  const monthly = typed ?? suggested;
  const months = monthsToReach(metrics.emergencyGap, monthly);
  const cost = metrics.essentialMonthlyCost;

  const milestones = [1, 3, metrics.targetMonths]
    .filter((value, index, all) => value <= metrics.targetMonths && all.indexOf(value) === index)
    .sort((a, b) => a - b)
    .map((value) => {
      const amount = Math.round(cost * value);
      return { value, amount, wait: monthsToReach(amount - metrics.emergencySavings, monthly) };
    });

  return (
    <div className="page">
      <div className="page-head">
        <h1>Your emergency fund</h1>
        <p className="lede">
          Money you can reach within days, so that a surprise does not become a debt.
        </p>
      </div>

      <div className="figures">
        <div className="figure">
          <p>Cover today</p>
          <p className="figure-value" data-testid="coverage">
            {metrics.coverageMonths === null ? "Not measurable" : formatMonths(metrics.coverageMonths)}
          </p>
          <p className="hint">
            {formatRupees(metrics.emergencySavings)} of emergency savings ÷ {formatRupees(cost)} a month
          </p>
        </div>
        <div className="figure figure-accent">
          <p>Target</p>
          <p className="figure-value" data-testid="target">
            {formatRupees(metrics.emergencyTarget)}
          </p>
          <p className="hint">
            {formatMonths(metrics.targetMonths)} of {formatRupees(cost)}
          </p>
        </div>
      </div>

      {cost === 0 ? (
        <p className="callout callout-warning">
          Your essential costs and repayments add up to ₹0, so a target cannot be worked out. Enter
          what a month would cost if you had to pay your own way.
        </p>
      ) : (
        <Meter
          label="Saved towards the target"
          value={`${formatRupees(metrics.emergencySavings)} of ${formatRupees(metrics.emergencyTarget)}`}
          percent={(metrics.emergencySavings / metrics.emergencyTarget) * 100}
          markerPercent={(1 / metrics.targetMonths) * 100}
          detail={
            metrics.emergencyGap > 0
              ? `Gap: ${formatRupees(metrics.emergencyGap)}. The line marks one month.`
              : "The target is met. The line marks one month."
          }
        />
      )}

      <section className="panel" aria-labelledby="target-heading">
        <h2 id="target-heading">How much cushion do you want?</h2>
        <div className="field">
          <label htmlFor="target-months">Months of essential costs</label>
          <select
            id="target-months"
            value={metrics.targetMonths}
            onChange={(event) =>
              update((current) => ({
                ...current,
                settings: { ...current.settings, targetMonths: Number(event.target.value) },
              }))
            }
          >
            {Array.from({ length: TARGET_MONTHS_LIMITS.max }, (_, i) => i + TARGET_MONTHS_LIMITS.min).map(
              (value) => (
                <option key={value} value={value}>
                  {value} {value === 1 ? "month" : "months"}
                  {value === defaultMonths ? " (suggested for your income)" : ""}
                </option>
              ),
            )}
          </select>
          <p className="hint">{ASSUMPTION_RATIONALE.targetMonths}</p>
        </div>
        {assumptions.targetMonthsOverride !== null && metrics.targetMonths < defaultMonths ? (
          <p className="callout callout-warning">
            This is below the {defaultMonths} months suggested for your kind of income. It changes
            your readiness result.
          </p>
        ) : null}
        <p className="hint">
          The monthly figure is essential expenses of {formatRupees(metrics.essentialExpenses)} plus
          repayments of {formatRupees(metrics.debtPayments)}. {ASSUMPTION_RATIONALE.debtAsEssential}
        </p>
      </section>

      {metrics.emergencyGap > 0 ? (
        <section className="section" aria-labelledby="time-heading">
          <h2 id="time-heading">When you would get there</h2>
          <TextField
            id="contribution"
            label="Added each month"
            hint={`Leave blank to use the ${formatRupees(suggested)} your cash flow currently allows.`}
            prefix="₹"
            value={state.contribution}
            onChange={(value) =>
              update((current) => ({ ...current, contribution: value.replace(/[^\d]/g, "").slice(0, 7) }))
            }
          />
          <p data-testid="time-to-target" aria-live="polite">
            <strong>
              {months === null
                ? "At ₹0 a month the target is not reached. Start by freeing up some room."
                : `At ${formatRupees(monthly)} a month: about ${months} ${months === 1 ? "month" : "months"}, around ${monthFromNow(months)}.`}
            </strong>
          </p>
          {typed !== null && typed > metrics.flexibleCash ? (
            <p className="callout callout-warning">
              {formatRupees(typed)} is more than the {formatRupees(metrics.flexibleCash)} your numbers
              leave free each month.
            </p>
          ) : null}
          {allocation.buckets.some((bucket) => bucket.id === "high-interest-debt") ? (
            <p className="callout">
              Your plan sends spare cash to high-interest debt after the first month of savings. Time
              spent there is not included in this estimate.
            </p>
          ) : null}
          <div className="table-scroll">
            <table>
              <caption>Milestones at that pace, with no interest assumed.</caption>
              <thead>
                <tr>
                  <th scope="col">Cover</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col">Reached</th>
                </tr>
              </thead>
              <tbody>
                {milestones.map((item) => (
                  <tr key={item.value}>
                    <th scope="row">{formatMonths(item.value)}</th>
                    <td className="num">{formatRupees(item.amount)}</td>
                    <td>
                      {item.wait === 0
                        ? "Already there"
                        : item.wait === null
                          ? "Not at ₹0 a month"
                          : `In ${item.wait} ${item.wait === 1 ? "month" : "months"}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <p className="callout">
        Keep this money where you can reach it within a few days and where its value does not fall.
        It is not investment money.
      </p>

      <StageFooter
        back={{ href: "/simulate", label: "Back to shocks" }}
        next={{ href: "/decide", label: "See my assessment" }}
      />
    </div>
  );
}
