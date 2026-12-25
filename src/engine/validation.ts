/**
 * Form drafts are strings. A blank stays blank: it is reported as missing and never read as 0.
 */
import { DEBT_KIND_LABELS } from "@/engine/config";
import { parseWholeNumber } from "@/lib/money";
import { rupees } from "@/engine/format";
import type {
  DebtKind,
  FinancialProfile,
  IncomeStability,
  IncomeType,
} from "@/engine/types";

export interface DebtDraft {
  id: string;
  kind: DebtKind | "";
  monthlyPayment: string;
  outstanding: string;
  annualRate: string;
}

export interface UpcomingDraft {
  id: string;
  label: string;
  amount: string;
  monthsAway: string;
  payFrom: "savings" | "income";
}

export type YesNo = "yes" | "no" | "";

export interface ProfileDraft {
  monthlyIncome: string;
  incomeType: IncomeType | "";
  incomeStability: IncomeStability | "";
  lowestMonthlyIncome: string;
  essentialExpenses: string;
  discretionaryExpenses: string;
  hasDebts: YesNo;
  debts: DebtDraft[];
  liquidSavings: string;
  investmentsValue: string;
  monthlyInvesting: string;
  hasUpcoming: YesNo;
  upcoming: UpcomingDraft[];
}

export type ProfileSection = "income" | "spending" | "debts" | "savings";

export const PROFILE_SECTIONS: ProfileSection[] = ["income", "spending", "debts", "savings"];

export type FieldErrors = Record<string, string>;

export const INPUT_LIMITS = {
  monthly: 1_000_000,
  total: 50_000_000,
  annualRate: 100,
  monthsAway: 60,
  debts: 6,
  upcoming: 4,
} as const;

export const INCOME_TYPES: { id: IncomeType; label: string }[] = [
  { id: "salary", label: "Salary" },
  { id: "stipend", label: "Internship stipend" },
  { id: "freelance", label: "Freelance or gig work" },
  { id: "allowance", label: "Allowance or part-time pay" },
];

export const STABILITY_OPTIONS: { id: IncomeStability; label: string; description: string }[] = [
  { id: "steady", label: "About the same each month", description: "You expect it to continue." },
  { id: "variable", label: "Changes a lot month to month", description: "Some months are much lower." },
  { id: "temporary", label: "Has an end date", description: "An internship or fixed contract." },
];

export function emptyProfileDraft(): ProfileDraft {
  return {
    monthlyIncome: "",
    incomeType: "",
    incomeStability: "",
    lowestMonthlyIncome: "",
    essentialExpenses: "",
    discretionaryExpenses: "",
    hasDebts: "",
    debts: [],
    liquidSavings: "",
    investmentsValue: "",
    monthlyInvesting: "",
    hasUpcoming: "",
    upcoming: [],
  };
}

export function draftFromProfile(profile: FinancialProfile): ProfileDraft {
  const text = (value: number | null) => (value === null ? "" : String(value));
  return {
    monthlyIncome: text(profile.monthlyIncome),
    incomeType: profile.incomeType,
    incomeStability: profile.incomeStability,
    lowestMonthlyIncome: text(profile.lowestMonthlyIncome),
    essentialExpenses: text(profile.essentialExpenses),
    discretionaryExpenses: text(profile.discretionaryExpenses),
    hasDebts: profile.debts.length > 0 ? "yes" : "no",
    debts: profile.debts.map((debt) => ({
      id: debt.id,
      kind: debt.kind,
      monthlyPayment: text(debt.monthlyPayment),
      outstanding: text(debt.outstanding),
      annualRate: text(debt.annualRate),
    })),
    liquidSavings: text(profile.liquidSavings),
    investmentsValue: text(profile.investmentsValue),
    monthlyInvesting: text(profile.monthlyInvesting),
    hasUpcoming: profile.upcomingExpenses.length > 0 ? "yes" : "no",
    upcoming: profile.upcomingExpenses.map((item) => ({
      id: item.id,
      label: item.label,
      amount: text(item.amount),
      monthsAway: text(item.monthsAway),
      payFrom: item.payFrom,
    })),
  };
}

function amountError(raw: string, max: number, zeroHint = true): string | null {
  if (raw.trim() === "") return zeroHint ? "Enter an amount. Use 0 if there is none." : "Enter an amount.";
  if (raw.includes("-")) return "Amounts cannot be negative.";
  const value = parseWholeNumber(raw);
  if (value === null) return "Use digits only, in whole rupees.";
  if (value > max) return `Enter an amount up to ${rupees(max)}.`;
  return null;
}

export function parseRate(raw: string): number | null {
  const cleaned = raw.replace(/[%\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value <= INPUT_LIMITS.annualRate ? value : null;
}

export function validateSection(draft: ProfileDraft, section: ProfileSection): FieldErrors {
  const errors: FieldErrors = {};
  const check = (id: string, raw: string, max: number, zeroHint = true) => {
    const message = amountError(raw, max, zeroHint);
    if (message) errors[id] = message;
  };

  if (section === "income") {
    check("monthlyIncome", draft.monthlyIncome, INPUT_LIMITS.monthly);
    if (!INCOME_TYPES.some((type) => type.id === draft.incomeType)) {
      errors.incomeType = "Choose where the money comes from.";
    }
    if (!STABILITY_OPTIONS.some((option) => option.id === draft.incomeStability)) {
      errors.incomeStability = "Choose how regular it is.";
    }
    if (draft.incomeStability === "variable" && draft.lowestMonthlyIncome.trim() !== "") {
      check("lowestMonthlyIncome", draft.lowestMonthlyIncome, INPUT_LIMITS.monthly);
      const low = parseWholeNumber(draft.lowestMonthlyIncome);
      const usual = parseWholeNumber(draft.monthlyIncome);
      if (low !== null && usual !== null && low > usual) {
        errors.lowestMonthlyIncome = "The lowest month cannot be higher than your average.";
      }
    }
  }

  if (section === "spending") {
    check("essentialExpenses", draft.essentialExpenses, INPUT_LIMITS.monthly);
    check("discretionaryExpenses", draft.discretionaryExpenses, INPUT_LIMITS.monthly);
  }

  if (section === "debts") {
    if (draft.hasDebts === "") {
      errors.hasDebts = "Choose Yes or No.";
    } else if (draft.hasDebts === "yes") {
      if (draft.debts.length === 0) errors.hasDebts = "Add the loan or card, or choose No.";
      draft.debts.forEach((debt, index) => {
        const id = `debt-${index}`;
        if (!debt.kind || !(debt.kind in DEBT_KIND_LABELS)) errors[`${id}-kind`] = "Choose the type.";
        check(`${id}-monthlyPayment`, debt.monthlyPayment, INPUT_LIMITS.monthly);
        if (debt.outstanding.trim() !== "") check(`${id}-outstanding`, debt.outstanding, INPUT_LIMITS.total);
        if (debt.annualRate.trim() !== "" && parseRate(debt.annualRate) === null) {
          errors[`${id}-annualRate`] = "Enter a yearly rate from 0 to 100.";
        }
        if (parseWholeNumber(debt.monthlyPayment) === 0 && !parseWholeNumber(debt.outstanding)) {
          errors[`${id}-outstanding`] = "With ₹0 a month, enter the balance you still owe.";
        }
      });
    }
  }

  if (section === "savings") {
    check("liquidSavings", draft.liquidSavings, INPUT_LIMITS.total);
    check("investmentsValue", draft.investmentsValue, INPUT_LIMITS.total);
    check("monthlyInvesting", draft.monthlyInvesting, INPUT_LIMITS.monthly);
    if (draft.hasUpcoming === "") {
      errors.hasUpcoming = "Choose Yes or No.";
    } else if (draft.hasUpcoming === "yes") {
      if (draft.upcoming.length === 0) errors.hasUpcoming = "Add the expense, or choose No.";
      draft.upcoming.forEach((item, index) => {
        const id = `upcoming-${index}`;
        if (item.label.trim() === "") errors[`${id}-label`] = "Say what it is for.";
        check(`${id}-amount`, item.amount, INPUT_LIMITS.total, false);
        if (parseWholeNumber(item.amount) === 0) errors[`${id}-amount`] = "Enter an amount above ₹0.";
        const months = parseWholeNumber(item.monthsAway);
        if (months === null || months < 1 || months > INPUT_LIMITS.monthsAway) {
          errors[`${id}-monthsAway`] = `Enter 1 to ${INPUT_LIMITS.monthsAway} months.`;
        }
      });
    }
  }

  return errors;
}

export function incompleteSections(draft: ProfileDraft): ProfileSection[] {
  return PROFILE_SECTIONS.filter((section) => Object.keys(validateSection(draft, section)).length > 0);
}

export function profileFromDraft(draft: ProfileDraft): FinancialProfile | null {
  if (incompleteSections(draft).length > 0) return null;
  const amount = (raw: string) => parseWholeNumber(raw) as number;
  const stability = draft.incomeStability as IncomeStability;
  return {
    monthlyIncome: amount(draft.monthlyIncome),
    incomeType: draft.incomeType as IncomeType,
    incomeStability: stability,
    lowestMonthlyIncome:
      stability === "variable" && draft.lowestMonthlyIncome.trim() !== ""
        ? amount(draft.lowestMonthlyIncome)
        : null,
    essentialExpenses: amount(draft.essentialExpenses),
    discretionaryExpenses: amount(draft.discretionaryExpenses),
    debts:
      draft.hasDebts === "yes"
        ? draft.debts.map((debt) => ({
            id: debt.id,
            kind: debt.kind as DebtKind,
            monthlyPayment: amount(debt.monthlyPayment),
            outstanding: debt.outstanding.trim() === "" ? null : amount(debt.outstanding),
            annualRate: debt.annualRate.trim() === "" ? null : parseRate(debt.annualRate),
          }))
        : [],
    liquidSavings: amount(draft.liquidSavings),
    investmentsValue: amount(draft.investmentsValue),
    monthlyInvesting: amount(draft.monthlyInvesting),
    upcomingExpenses:
      draft.hasUpcoming === "yes"
        ? draft.upcoming.map((item) => ({
            id: item.id,
            label: item.label.trim(),
            amount: amount(item.amount),
            monthsAway: amount(item.monthsAway),
            payFrom: item.payFrom,
          }))
        : [],
  };
}

/** Inputs that are allowed but look inconsistent. They never block, they ask for a second look. */
export function profileWarnings(draft: ProfileDraft, section: ProfileSection): string[] {
  const value = (raw: string) => parseWholeNumber(raw);
  const income = value(draft.monthlyIncome);
  const essential = value(draft.essentialExpenses);
  const other = value(draft.discretionaryExpenses);
  const savings = value(draft.liquidSavings);
  const sip = value(draft.monthlyInvesting);
  const repayments =
    draft.hasDebts === "yes"
      ? draft.debts.reduce((sum, debt) => sum + (value(debt.monthlyPayment) ?? 0), 0)
      : 0;
  const warnings: string[] = [];

  if (section === "income" && income === 0) {
    warnings.push("With ₹0 income, investing will not be suggested.");
  }
  if (section === "spending") {
    if (essential === 0) {
      warnings.push("₹0 essential costs means an emergency cushion cannot be measured.");
    }
    if (income !== null && essential !== null && other !== null && essential + other > income) {
      warnings.push(`Spending is higher than your ${rupees(income)} income. Keep it if that is right.`);
    }
  }
  if (section === "debts" && draft.hasDebts === "yes") {
    if (income !== null && repayments > income) warnings.push("Repayments are higher than your income.");
    for (const debt of draft.debts) {
      const paid = value(debt.monthlyPayment);
      const owed = value(debt.outstanding);
      if (paid !== null && owed !== null && owed > 0 && owed < paid) {
        warnings.push("A balance is smaller than its monthly payment. Check both amounts.");
        break;
      }
    }
  }
  if (section === "savings") {
    if (income !== null && income > 0 && savings !== null && savings > income * 60) {
      warnings.push("Savings are more than five years of income. Check the amount.");
    }
    if (income !== null && sip !== null && sip > income) {
      warnings.push("Monthly investing is higher than income. Check the amount.");
    }
  }
  return warnings;
}
