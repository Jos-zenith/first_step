import Link from "next/link";
import { Ledger } from "@/components/Ledger";
import { statementRows, statementScale } from "@/components/ledgerRows";
import { getPersona, personas } from "@/data/personas";
import { OUTCOME_LABELS } from "@/engine/explain";
import { formatMonths } from "@/engine/format";
import { assessReadiness } from "@/engine/readiness";
import { formatRupees } from "@/lib/money";

const STAGES = [
  ["Understand", "Income, spending, debts, savings and what is coming up."],
  ["Plan", "Where each rupee goes, and what is actually free."],
  ["Simulate", "What a pay cut, a surprise bill or a market fall would do."],
  ["Protect", "How long your savings would last, and the gap to your target."],
  ["Decide", "Whether to invest yet, with every reason shown."],
  ["Progress", "A monthly check-in as your position changes."],
];

export default function HomePage() {
  // The example is computed by the same engine the app uses, from a fictional profile.
  const example = getPersona("first-job") ?? personas[0];
  const assessment = assessReadiness(example.profile);
  const { metrics, outcome } = assessment;

  return (
    <div className="page page-wide">
      <section className="hero">
        <div className="hero-text">
          <h1>Understand your financial readiness before making your first investment.</h1>
          <p className="lede">
            For students, interns and first-job earners in India. See what is free to invest, what
            could knock you off course, and what to do next. Sometimes the answer is to wait.
          </p>
          <div className="actions">
            <Link className="btn btn-primary" href="/understand">
              Check my readiness
            </Link>
            <a className="btn btn-secondary" href="#demos">
              Try a demo
            </a>
          </div>
          <p className="hint">No account. About five minutes. Your numbers stay in this browser.</p>
        </div>

        <figure className="panel">
          <figcaption>
            <h2>A surplus is not spare money</h2>
            <p className="hint">
              Example with a fictional first-job earner on {formatRupees(metrics.planningIncome)} a month.
            </p>
          </figcaption>
          <Ledger rows={statementRows(assessment)} scale={statementScale(assessment)} />
          <p className="small">
            <strong>{OUTCOME_LABELS[outcome]}.</strong>{" "}
            {metrics.coverageMonths === null
              ? ""
              : `Savings cover ${formatMonths(metrics.coverageMonths)} of essential costs; the target is ${formatMonths(metrics.targetMonths)}.`}
          </p>
        </figure>
      </section>

      <section className="section" aria-labelledby="how-heading">
        <h2 id="how-heading">Six steps, in order</h2>
        <ol className="stage-list">
          {STAGES.map(([name, detail], index) => (
            <li key={name}>
              <span aria-hidden="true">{index + 1}</span>
              <span>
                <strong>{name}</strong>
                <br />
                <span className="muted small">{detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="section" id="demos" aria-labelledby="demo-heading">
        <h2 id="demo-heading">Try it with a fictional person</h2>
        <p className="lede">Each result below is calculated from the figures shown. Change any of them.</p>
        <ul className="demo-list">
          {personas.map((persona) => {
            const result = assessReadiness(persona.profile);
            return (
              <li className="demo" key={persona.id} data-persona={persona.id}>
                <div>
                  <h3>{persona.name}</h3>
                  <p className="small muted">{persona.summary}</p>
                </div>
                <div className="small">
                  <p className="num">{formatRupees(persona.profile.monthlyIncome)} a month</p>
                  <p className={`text-${result.outcome}`}>
                    <strong>{OUTCOME_LABELS[result.outcome]}</strong>
                  </p>
                </div>
                <Link className="btn btn-secondary" href={`/understand?persona=${persona.id}`}>
                  Open<span className="sr-only"> the {persona.name} demo</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="band" aria-labelledby="limits-heading">
        <h2 id="limits-heading">What this tool will not do</h2>
        <ul className="bullets">
          <li>Recommend a fund, a share or any real product.</li>
          <li>Promise or predict a return.</li>
          <li>Assume you should be investing. Waiting is often the right result.</li>
          <li>Send your numbers anywhere.</li>
        </ul>
      </section>
    </div>
  );
}
