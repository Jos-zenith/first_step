"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ExplainToggle } from "@/components/ExplainToggle";
import { LoadingState } from "@/components/PageStates";
import { RiskExplanation } from "@/components/RiskExplanation";
import { TextField } from "@/components/TextField";
import { useAppState } from "@/components/useAppState";
import { goalDefinitions, goalTitle, horizonDefinitions, horizonLabel } from "@/data/goals";
import { getPersona } from "@/data/personas";
import { riskQuestions } from "@/data/riskQuestions";
import { DEBT_KIND_LABELS } from "@/engine/config";
import {
  emptyProfileDraft,
  incompleteSections,
  INCOME_TYPES,
  INPUT_LIMITS,
  PROFILE_SECTIONS,
  profileFromDraft,
  profileWarnings,
  STABILITY_OPTIONS,
  validateSection,
  type DebtDraft,
  type ProfileDraft,
  type ProfileSection,
  type UpcomingDraft,
} from "@/engine/validation";
import type { FinancialProfile } from "@/engine/types";
import { recordEvent } from "@/lib/events";
import { formatRupees } from "@/lib/money";
import { riskLevelLabel, scoreRisk } from "@/lib/risk";
import { LAST_WIZARD_STEP, resetStore, stateFromPersona } from "@/lib/storage";
import { goalFromDraft, goalIsBlank, validateGoalFields, type FieldErrors } from "@/lib/validation";
import type { AppState, GoalDraft, GoalType, TimeHorizon } from "@/types";

const STEPS = [
  { short: "Income", title: "What comes in each month?" },
  { short: "Spending", title: "What do you spend each month?" },
  { short: "Debts", title: "Do you owe anything?" },
  { short: "Savings", title: "What have you saved, and what is coming?" },
  { short: "Goals", title: "A goal, and how losses feel" },
  { short: "Review", title: "Check your numbers" },
];

function focusField(id: string) {
  const node = document.getElementById(id);
  if (!node) return;
  if (node instanceof HTMLInputElement || node instanceof HTMLSelectElement) {
    node.focus();
    return;
  }
  node.querySelector("input")?.focus();
}

let entryCounter = 0;
const entryId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(entryCounter += 1)}`;

export function UnderstandWizard() {
  const router = useRouter();
  const personaParam = useSearchParams().get("persona");
  const { loaded, persisted, state, update } = useAppState();
  const [attempted, setAttempted] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef<number | null>(null);

  const requested = personaParam ? getPersona(personaParam) : undefined;
  const hasNumbers = JSON.stringify(state.profile) !== JSON.stringify(emptyProfileDraft());
  const askBeforeReplacing = Boolean(requested && state.personaId !== requested.id && hasNumbers);

  useEffect(() => {
    recordEvent("starter_started");
  }, []);

  useEffect(() => {
    if (!loaded || !requested || askBeforeReplacing) return;
    if (state.personaId !== requested.id) update(() => stateFromPersona(requested));
    router.replace("/understand", { scroll: false });
  }, [loaded, requested, askBeforeReplacing, state.personaId, update, router]);

  const step = state.wizardStep;

  useEffect(() => {
    if (!loaded) return;
    if (previousStep.current !== null && previousStep.current !== step) headingRef.current?.focus();
    previousStep.current = step;
  }, [loaded, step]);

  if (!loaded) return <LoadingState />;

  const profile = state.profile;
  const section = step < PROFILE_SECTIONS.length ? PROFILE_SECTIONS[step] : null;
  let errors: FieldErrors = {};
  if (attempted && section) errors = validateSection(profile, section);
  if (attempted && step === 4 && !goalIsBlank(state.goal)) errors = validateGoalFields(state.goal);
  const warnings = section ? profileWarnings(profile, section) : [];
  const comfort = scoreRisk(state.riskAnswers);

  const setProfile = (patch: Partial<ProfileDraft>) =>
    update((current) => ({ ...current, profile: { ...current.profile, ...patch } }));
  const setGoal = (patch: Partial<GoalDraft>) =>
    update((current) => ({ ...current, goal: { ...current.goal, ...patch } }));
  const setDebt = (index: number, patch: Partial<DebtDraft>) =>
    setProfile({ debts: profile.debts.map((debt, i) => (i === index ? { ...debt, ...patch } : debt)) });
  const setUpcoming = (index: number, patch: Partial<UpcomingDraft>) =>
    setProfile({ upcoming: profile.upcoming.map((item, i) => (i === index ? { ...item, ...patch } : item)) });

  const newDebt = (): DebtDraft => ({ id: entryId("debt"), kind: "", monthlyPayment: "", outstanding: "", annualRate: "" });
  const newUpcoming = (): UpcomingDraft => ({ id: entryId("due"), label: "", amount: "", monthsAway: "", payFrom: "savings" });

  function goTo(next: number) {
    setAttempted(false);
    update((current) => ({ ...current, wizardStep: next }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = section
      ? validateSection(profile, section)
      : step === 4 && !goalIsBlank(state.goal)
        ? validateGoalFields(state.goal)
        : {};
    const first = Object.keys(found)[0];
    if (first) {
      setAttempted(true);
      focusField(first);
      return;
    }
    if (step >= LAST_WIZARD_STEP) return;
    if (step === 3 && profileFromDraft(profile)) recordEvent("snapshot_completed");
    if (step === 4 && goalFromDraft(state.goal)) recordEvent("goal_completed");
    if (step === 4 && comfort) recordEvent("risk_completed");
    setAttempted(false);
    update((current) => ({
      ...current,
      wizardStep: step + 1,
      furthestStep: Math.max(current.furthestStep, step + 1),
    }));
  }

  const persona = state.personaId ? getPersona(state.personaId) : undefined;

  return (
    <div className="page">
      {askBeforeReplacing && requested ? (
        <div className="callout callout-warning" role="alert">
          <p>
            Opening the {requested.name} demo replaces the numbers, reviews and practice choice saved
            in this browser.
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => update(() => stateFromPersona(requested))}
            >
              Replace with the demo
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => router.replace("/understand")}>
              Keep my numbers
            </button>
          </div>
        </div>
      ) : null}
      {!persisted ? (
        <p className="callout callout-warning" role="alert">
          This browser is not allowing data to be saved, so your answers will be lost on reload.
        </p>
      ) : null}
      {persona ? (
        <p className="callout" role="status">
          You are looking at the fictional {persona.name} demo. Change any number.
        </p>
      ) : null}

      <div>
        <ol className="steps" aria-label="Sections">
          {STEPS.map((item, index) => (
            <li key={item.short} className={index <= state.furthestStep ? "is-reached" : undefined}>
              <button
                type="button"
                aria-current={index === step ? "step" : undefined}
                disabled={index > state.furthestStep}
                onClick={() => goTo(index)}
              >
                <span className="step-number">{index + 1}</span>{" "}
                <span className="step-name">{item.short}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="steps-current" aria-hidden="true">
          Section {step + 1} of {STEPS.length}: {STEPS[step].short}
        </p>
      </div>

      <form className="section" onSubmit={handleSubmit} noValidate>
        <h1 ref={headingRef} tabIndex={-1}>
          {STEPS[step].title}
        </h1>

        {step === 0 ? (
          <div className="stack">
            <TextField
              id="monthlyIncome"
              label="Monthly take-home income"
              hint="What actually reaches you after tax and PF. If it varies, use the average of the last six months."
              prefix="₹"
              value={profile.monthlyIncome}
              error={errors.monthlyIncome}
              onChange={(value) => setProfile({ monthlyIncome: value })}
            />
            <ChoiceGroup
              id="incomeType"
              name="incomeType"
              legend="Where does it come from?"
              layout="inline"
              value={profile.incomeType || null}
              error={errors.incomeType}
              options={INCOME_TYPES}
              onChange={(id) => setProfile({ incomeType: id as ProfileDraft["incomeType"] })}
            />
            <ChoiceGroup
              id="incomeStability"
              name="incomeStability"
              legend="How regular is it?"
              hint="Less regular income needs a bigger cushion."
              value={profile.incomeStability || null}
              error={errors.incomeStability}
              options={STABILITY_OPTIONS}
              onChange={(id) => setProfile({ incomeStability: id as ProfileDraft["incomeStability"] })}
            />
            {profile.incomeStability === "variable" ? (
              <TextField
                id="lowestMonthlyIncome"
                label="Lowest month in the last six (optional)"
                hint="Your plan is built on this, so that it still works in a lean month. If left blank, the average is reduced by 25%."
                prefix="₹"
                value={profile.lowestMonthlyIncome}
                error={errors.lowestMonthlyIncome}
                onChange={(value) => setProfile({ lowestMonthlyIncome: value })}
              />
            ) : null}
          </div>
        ) : null}

        {step === 1 ? (
          <div className="stack">
            <TextField
              id="essentialExpenses"
              label="Essential monthly expenses"
              hint="Rent, food, utilities, transport, phone, insurance and family support. Leave out EMIs and card bills; they come next."
              prefix="₹"
              value={profile.essentialExpenses}
              error={errors.essentialExpenses}
              onChange={(value) => setProfile({ essentialExpenses: value })}
            />
            <TextField
              id="discretionaryExpenses"
              label="Other monthly spending"
              hint="Eating out, shopping, subscriptions, outings. Things you could cut if you had to."
              prefix="₹"
              value={profile.discretionaryExpenses}
              error={errors.discretionaryExpenses}
              onChange={(value) => setProfile({ discretionaryExpenses: value })}
            />
          </div>
        ) : null}

        {step === 2 ? (
          <div className="stack">
            <ChoiceGroup
              id="hasDebts"
              name="hasDebts"
              legend="Do you have a loan, EMI, or a card or pay-later balance you carry over?"
              hint="A card you pay off in full each month does not count."
              layout="inline"
              value={profile.hasDebts || null}
              error={errors.hasDebts}
              options={[
                { id: "no", label: "No" },
                { id: "yes", label: "Yes" },
              ]}
              onChange={(id) =>
                setProfile({
                  hasDebts: id as "yes" | "no",
                  debts: id === "yes" && profile.debts.length === 0 ? [newDebt()] : profile.debts,
                })
              }
            />
            {profile.hasDebts === "yes" ? (
              <>
                {profile.debts.map((debt, index) => (
                  <fieldset className="entry choice-set" key={debt.id}>
                    <legend className="sr-only">Debt {index + 1}</legend>
                    <div className="field">
                      <label htmlFor={`debt-${index}-kind`}>Type</label>
                      <select
                        id={`debt-${index}-kind`}
                        value={debt.kind}
                        aria-invalid={errors[`debt-${index}-kind`] ? true : undefined}
                        onChange={(event) => setDebt(index, { kind: event.target.value as DebtDraft["kind"] })}
                      >
                        <option value="">Choose one</option>
                        {Object.entries(DEBT_KIND_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                      {errors[`debt-${index}-kind`] ? (
                        <p className="field-error" role="alert">
                          {errors[`debt-${index}-kind`]}
                        </p>
                      ) : null}
                    </div>
                    <TextField
                      id={`debt-${index}-monthlyPayment`}
                      label="Paid each month"
                      hint="Use 0 if repayment has not started."
                      prefix="₹"
                      value={debt.monthlyPayment}
                      error={errors[`debt-${index}-monthlyPayment`]}
                      onChange={(value) => setDebt(index, { monthlyPayment: value })}
                    />
                    <div className="field-grid two">
                      <TextField
                        id={`debt-${index}-outstanding`}
                        label="Still owed (optional)"
                        prefix="₹"
                        value={debt.outstanding}
                        error={errors[`debt-${index}-outstanding`]}
                        onChange={(value) => setDebt(index, { outstanding: value })}
                      />
                      <TextField
                        id={`debt-${index}-annualRate`}
                        label="Yearly interest (optional)"
                        suffix="%"
                        inputMode="decimal"
                        value={debt.annualRate}
                        error={errors[`debt-${index}-annualRate`]}
                        onChange={(value) => setDebt(index, { annualRate: value })}
                      />
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() => setProfile({ debts: profile.debts.filter((_, i) => i !== index) })}
                      >
                        Remove this debt
                      </button>
                    </div>
                  </fieldset>
                ))}
                {profile.debts.length < INPUT_LIMITS.debts ? (
                  <div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setProfile({ debts: [...profile.debts, newDebt()] })}
                    >
                      Add another debt
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
            <ExplainToggle label="Why do we ask?">
              <p>
                Repayments come out before anything can be saved, and costly debt usually deserves your
                spare money before any investment does. The interest rate is on your statement or loan
                letter. Without it, card, pay-later and personal loan balances are treated as
                high-interest.
              </p>
            </ExplainToggle>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="stack">
            <TextField
              id="liquidSavings"
              label="Money you could use within a few days"
              hint="Savings account, cash, a fixed deposit you can break. Include money you are holding for upcoming bills."
              prefix="₹"
              value={profile.liquidSavings}
              error={errors.liquidSavings}
              onChange={(value) => setProfile({ liquidSavings: value })}
            />
            <div className="field-grid two">
              <TextField
                id="investmentsValue"
                label="Current investments"
                hint="Value of mutual funds, shares or crypto."
                prefix="₹"
                value={profile.investmentsValue}
                error={errors.investmentsValue}
                onChange={(value) => setProfile({ investmentsValue: value })}
              />
              <TextField
                id="monthlyInvesting"
                label="Monthly SIPs running"
                hint="Money already committed each month."
                prefix="₹"
                value={profile.monthlyInvesting}
                error={errors.monthlyInvesting}
                onChange={(value) => setProfile({ monthlyInvesting: value })}
              />
            </div>
            <ChoiceGroup
              id="hasUpcoming"
              name="hasUpcoming"
              legend="Any large expense in the next few years?"
              hint="Fees, a phone or laptop, a wedding, an annual premium, a deposit."
              layout="inline"
              value={profile.hasUpcoming || null}
              error={errors.hasUpcoming}
              options={[
                { id: "no", label: "No" },
                { id: "yes", label: "Yes" },
              ]}
              onChange={(id) =>
                setProfile({
                  hasUpcoming: id as "yes" | "no",
                  upcoming: id === "yes" && profile.upcoming.length === 0 ? [newUpcoming()] : profile.upcoming,
                })
              }
            />
            {profile.hasUpcoming === "yes" ? (
              <>
                {profile.upcoming.map((item, index) => (
                  <fieldset className="entry choice-set" key={item.id}>
                    <legend className="sr-only">Upcoming expense {index + 1}</legend>
                    <TextField
                      id={`upcoming-${index}-label`}
                      label="What is it for?"
                      inputMode="text"
                      value={item.label}
                      error={errors[`upcoming-${index}-label`]}
                      onChange={(value) => setUpcoming(index, { label: value })}
                    />
                    <div className="field-grid two">
                      <TextField
                        id={`upcoming-${index}-amount`}
                        label="How much?"
                        prefix="₹"
                        value={item.amount}
                        error={errors[`upcoming-${index}-amount`]}
                        onChange={(value) => setUpcoming(index, { amount: value })}
                      />
                      <TextField
                        id={`upcoming-${index}-monthsAway`}
                        label="Due in"
                        suffix="months"
                        value={item.monthsAway}
                        error={errors[`upcoming-${index}-monthsAway`]}
                        onChange={(value) => setUpcoming(index, { monthsAway: value })}
                      />
                    </div>
                    <ChoiceGroup
                      id={`upcoming-${index}-payFrom`}
                      name={`upcoming-${index}-payFrom`}
                      legend="How will you pay for it?"
                      layout="inline"
                      value={item.payFrom}
                      options={[
                        { id: "savings", label: "From current savings" },
                        { id: "income", label: "Save up from income" },
                      ]}
                      onChange={(id) => setUpcoming(index, { payFrom: id as "savings" | "income" })}
                    />
                    <div>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() => setProfile({ upcoming: profile.upcoming.filter((_, i) => i !== index) })}
                      >
                        Remove this expense
                      </button>
                    </div>
                  </fieldset>
                ))}
                {profile.upcoming.length < INPUT_LIMITS.upcoming ? (
                  <div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setProfile({ upcoming: [...profile.upcoming, newUpcoming()] })}
                    >
                      Add another expense
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        {step === 4 ? (
          <div className="stack">
            <p className="lede">Both parts are optional. Neither changes your readiness result.</p>
            <h2>A goal to track</h2>
            <ChoiceGroup
              id="type"
              name="goal-type"
              legend="What are you working towards?"
              value={state.goal.type}
              error={errors.type}
              options={goalDefinitions.map((item) => ({ id: item.type, label: item.title, description: item.description }))}
              onChange={(id) => setGoal({ type: id as GoalType })}
            />
            <TextField
              id="targetAmount"
              label="Target amount"
              prefix="₹"
              value={state.goal.targetAmount}
              error={errors.targetAmount}
              onChange={(value) => setGoal({ targetAmount: value })}
            />
            <ChoiceGroup
              id="horizon"
              name="horizon"
              legend="When might you need it?"
              hint="Money needed soon has less time to recover from a fall."
              layout="inline"
              value={state.goal.horizon}
              error={errors.horizon}
              options={horizonDefinitions.map((item) => ({ id: item.id, label: item.label }))}
              onChange={(id) => setGoal({ horizon: id as TimeHorizon })}
            />
            {!goalIsBlank(state.goal) ? (
              <div>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setGoal({ type: null, targetAmount: "", horizon: null })}
                >
                  Clear this goal
                </button>
              </div>
            ) : null}

            <h2>How a loss would feel</h2>
            {riskQuestions.map((question) => (
              <ChoiceGroup
                key={question.id}
                id={question.id}
                name={question.id}
                legend={question.prompt}
                hint={question.help}
                value={state.riskAnswers[question.id] ?? null}
                options={question.options.map((option) => ({ id: option.id, label: option.label }))}
                onChange={(id) =>
                  update((current) => ({ ...current, riskAnswers: { ...current.riskAnswers, [question.id]: id } }))
                }
              />
            ))}
            {comfort ? <RiskExplanation profile={comfort} /> : null}
          </div>
        ) : null}

        {step === LAST_WIZARD_STEP ? <Review state={state} goTo={goTo} update={update} /> : null}

        {warnings.length > 0 ? (
          <div className="callout callout-warning" role="status">
            {warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        ) : null}

        <div className="actions actions-split">
          {step > 0 ? (
            <button className="btn btn-quiet" type="button" onClick={() => goTo(step - 1)}>
              Back
            </button>
          ) : (
            <Link className="btn btn-quiet" href="/">
              Back to start
            </Link>
          )}
          {step < LAST_WIZARD_STEP ? (
            <button className="btn btn-primary" type="submit">
              Continue
            </button>
          ) : incompleteSections(profile).length === 0 ? (
            <Link className="btn btn-primary" href="/plan">
              See where my money goes
            </Link>
          ) : null}
        </div>
      </form>

      <div>
        <button className="btn btn-quiet" type="button" onClick={() => setConfirmReset(true)}>
          Start over
        </button>
      </div>
      <ConfirmDialog
        open={confirmReset}
        title="Clear everything?"
        body="This removes your numbers, reviews and practice choice from this browser."
        confirmLabel="Clear saved answers"
        cancelLabel="Keep them"
        onConfirm={() => {
          resetStore();
          setAttempted(false);
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}

function Review({
  state,
  goTo,
  update,
}: {
  state: AppState;
  goTo: (step: number) => void;
  update: (change: (current: AppState) => AppState) => void;
}) {
  const missing = incompleteSections(state.profile);
  const profile = profileFromDraft(state.profile);
  const goal = goalFromDraft(state.goal);
  const comfort = scoreRisk(state.riskAnswers);

  const block = (title: string, index: number, lines: string[]) => (
    <div className="summary-block">
      <div className="summary-head">
        <h2>{title}</h2>
        <button type="button" className="btn btn-quiet" onClick={() => goTo(index)}>
          Edit<span className="sr-only"> {title.toLowerCase()}</span>
        </button>
      </div>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
  const lines = (section: ProfileSection, describe: (complete: FinancialProfile) => string[]) =>
    missing.includes(section) ? ["Not complete yet."] : profile ? describe(profile) : ["Entered."];

  return (
    <div className="stack">
      {missing.length > 0 ? (
        <p className="callout callout-warning">
          Some sections need another look. Nothing is calculated until they are complete.
        </p>
      ) : null}
      {block(
        "Income",
        0,
        lines("income", (p) => [
          `${formatRupees(p.monthlyIncome)} a month, ${STABILITY_OPTIONS.find((o) => o.id === p.incomeStability)?.label.toLowerCase()}.`,
          ...(p.lowestMonthlyIncome !== null ? [`Lowest month ${formatRupees(p.lowestMonthlyIncome)}.`] : []),
        ]),
      )}
      {block(
        "Spending",
        1,
        lines("spending", (p) => [
          `Essential ${formatRupees(p.essentialExpenses)}, other ${formatRupees(p.discretionaryExpenses)}.`,
        ]),
      )}
      {block(
        "Debts",
        2,
        lines("debts", (p) =>
          p.debts.length === 0
            ? ["No loans or carried balances."]
            : p.debts.map((debt) => `${DEBT_KIND_LABELS[debt.kind]}: ${formatRupees(debt.monthlyPayment)} a month.`),
        ),
      )}
      {block(
        "Savings",
        3,
        lines("savings", (p) => [
          `${formatRupees(p.liquidSavings)} in savings, ${formatRupees(p.investmentsValue)} invested, ${formatRupees(p.monthlyInvesting)} a month in SIPs.`,
          ...(p.upcomingExpenses.length === 0
            ? ["No large expenses coming up."]
            : p.upcomingExpenses.map(
                (item) => `${item.label}: ${formatRupees(item.amount)} in ${item.monthsAway} months.`,
              )),
        ]),
      )}
      {block("Goal and comfort", 4, [
        goal
          ? `${goalTitle(goal.type)}: ${formatRupees(goal.targetAmount)}, ${horizonLabel(goal.horizon)}.`
          : "No goal added.",
        comfort ? `Comfort with losses: ${riskLevelLabel(comfort.level)}.` : "Comfort questions not answered.",
      ])}
      <ChoiceGroup
        id="confidence"
        name="confidence"
        layout="scale"
        legend="Before you see the result, how confident do you feel about a first investment? (optional)"
        hint="1 is not at all, 5 is very. Any answer is fine."
        value={state.confidenceBaseline === null ? null : String(state.confidenceBaseline)}
        options={[1, 2, 3, 4, 5].map((score) => ({ id: String(score), label: String(score) }))}
        onChange={(id) => update((current) => ({ ...current, confidenceBaseline: Number(id) }))}
      />
    </div>
  );
}
