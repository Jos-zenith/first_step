"use client";

import { Ledger } from "@/components/Ledger";
import { statementRows, statementScale } from "@/components/ledgerRows";
import { LoadingState, NeedsNumbers } from "@/components/PageStates";
import { StageFooter } from "@/components/StageFooter";
import { useAppState, useMarkVisited } from "@/components/useAppState";
import { HAIRCUT_LIMITS, SAFETY_MARGIN_LIMITS } from "@/engine/config";
import { assessState } from "@/lib/assessment";
import { formatRupees } from "@/lib/money";
import type { UserSettings } from "@/types";

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

export function PlanView() {
  const { loaded, state, update } = useAppState();
  useMarkVisited("plan", "plan_viewed");

  if (!loaded) return <LoadingState />;
  const assessed = assessState(state);
  if (!assessed) return <NeedsNumbers title="Where your money goes" state={state} />;

  const { assessment, assumptions, profile } = assessed;
  const { metrics, allocation } = assessment;
  const setSetting = (patch: Partial<UserSettings>) =>
    update((current) => ({ ...current, settings: { ...current.settings, ...patch } }));

  return (
    <div className="page">
      <div className="page-head">
        <h1>Where your money goes each month</h1>
        <p className="lede">What is left over is not the same as what is free to invest.</p>
      </div>

      <div className="figures">
        <div className="figure">
          <p>{metrics.netCashFlow < 0 ? "Short each month" : "Monthly surplus"}</p>
          <p className={`figure-value${metrics.netCashFlow < 0 ? " is-negative" : ""}`} data-testid="surplus">
            {formatRupees(Math.abs(metrics.netCashFlow))}
          </p>
          <p className="hint">Income less essentials, other spending and repayments.</p>
        </div>
        <div className="figure figure-accent">
          <p>Free to invest</p>
          <p className="figure-value" data-testid="investable">
            {formatRupees(allocation.investable)}
          </p>
          <p className="hint">
            What remains after coming expenses, existing SIPs, a safety margin and your emergency fund.
          </p>
        </div>
      </div>

      <section className="section" aria-labelledby="statement-heading">
        <h2 id="statement-heading">The month, line by line</h2>
        <div className="panel">
          <Ledger rows={statementRows(assessment)} scale={statementScale(assessment)} />
        </div>
        {metrics.netCashFlow < 0 ? (
          <p className="callout callout-danger">
            Spending is {formatRupees(-metrics.netCashFlow)} more than income, so there is nothing to
            divide up. Closing that gap comes first.
          </p>
        ) : null}
        {metrics.commitmentShortfall > 0 ? (
          <p className="callout callout-warning">
            Coming expenses and SIPs need {formatRupees(metrics.commitmentShortfall)} more each month
            than your surplus.
          </p>
        ) : null}
      </section>

      <section className="section" aria-labelledby="holdings-heading">
        <h2 id="holdings-heading">What you hold today</h2>
        <div className="table-scroll">
          <table>
            <tbody>
              <tr>
                <td>Liquid savings</td>
                <td className="num">{formatRupees(metrics.liquidSavings)}</td>
              </tr>
              <tr>
                <td>Held back for coming expenses</td>
                <td className="num">{formatRupees(metrics.reservedFromSavings)}</td>
              </tr>
              <tr>
                <td>
                  <strong>Counted as emergency savings</strong>
                </td>
                <td className="num">
                  <strong>{formatRupees(metrics.emergencySavings)}</strong>
                </td>
              </tr>
              <tr>
                <td>Investments, not counted because their value can fall</td>
                <td className="num">{formatRupees(metrics.investmentsValue)}</td>
              </tr>
              <tr>
                <td>Still owed on loans and cards, where entered</td>
                <td className="num">
                  {formatRupees(profile.debts.reduce((sum, debt) => sum + (debt.outstanding ?? 0), 0))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="band" aria-labelledby="assumptions-heading">
        <h2 id="assumptions-heading">Change an assumption</h2>
        <div className="field-grid two">
          <div className="field">
            <label htmlFor="margin">Safety margin</label>
            <p className="hint">Share of free cash left unassigned.</p>
            <select
              id="margin"
              value={Math.round(assumptions.safetyMarginRate * 100)}
              onChange={(event) => setSetting({ safetyMarginPercent: Number(event.target.value) })}
            >
              {range(SAFETY_MARGIN_LIMITS.min * 100, SAFETY_MARGIN_LIMITS.max * 100, 5).map((value) => (
                <option key={value} value={value}>
                  {value}%
                </option>
              ))}
            </select>
          </div>
          {metrics.incomeAdjustment === "haircut" ? (
            <div className="field">
              <label htmlFor="haircut">Lean-month reduction</label>
              <p className="hint">Taken off your average income when planning.</p>
              <select
                id="haircut"
                value={Math.round(assumptions.variableIncomeHaircut * 100)}
                onChange={(event) => setSetting({ haircutPercent: Number(event.target.value) })}
              >
                {range(HAIRCUT_LIMITS.min * 100, HAIRCUT_LIMITS.max * 100, 5).map((value) => (
                  <option key={value} value={value}>
                    {value}%
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
        <p className="hint">The emergency fund target is set on the Protect step.</p>
      </section>

      <StageFooter
        back={{ href: "/understand", label: "Edit my numbers" }}
        next={{ href: "/simulate", label: "Test it against a shock" }}
      />
    </div>
  );
}
