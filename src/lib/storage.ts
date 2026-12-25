import { goalDefinitions, horizonDefinitions } from "@/data/goals";
import { getInvestmentOption } from "@/data/investmentOptions";
import { getPersona } from "@/data/personas";
import { riskQuestions } from "@/data/riskQuestions";
import { DEBT_KIND_LABELS, HAIRCUT_LIMITS, SAFETY_MARGIN_LIMITS, TARGET_MONTHS_LIMITS } from "@/engine/config";
import {
  draftFromProfile,
  emptyProfileDraft,
  INPUT_LIMITS,
  type DebtDraft,
  type ProfileDraft,
  type UpcomingDraft,
} from "@/engine/validation";
import { clearPrototypeEvents } from "@/lib/events";
import { parseWholeNumber } from "@/lib/money";
import { SIMULATION_AMOUNT_MAX } from "@/lib/simulationSession";
import type {
  AppState,
  FirewallChoice,
  GoalDraft,
  GoalType,
  MonthlyReview,
  SavedSimulation,
  ScenarioComfort,
  TimeHorizon,
  UserPersona,
  UserSettings,
} from "@/types";

export const STORAGE_KEY = "groww-starter-prototype-v1";
export const REVIEW_LIMIT = 24;
export const LAST_WIZARD_STEP = 5;

export function emptyState(): AppState {
  return {
    version: 2,
    personaId: null,
    profile: emptyProfileDraft(),
    goal: { type: null, targetAmount: "", horizon: null },
    riskAnswers: {},
    wizardStep: 0,
    furthestStep: 0,
    settings: { targetMonths: null, safetyMarginPercent: null, haircutPercent: null },
    contribution: "",
    visited: { plan: false, simulate: false, protect: false, decide: false },
    reviews: [],
    goalSaved: "",
    confidenceBaseline: null,
    confidenceNow: null,
    selectedOptionId: null,
    simulationAmount: "",
    allocationPercent: null,
    scenarioComfort: null,
    scenarioAcknowledged: false,
    firewallChoice: null,
    savedSimulation: null,
    updatedAt: null,
  };
}

/** A demo fills every input, so the wizard opens on the review step. */
export function stateFromPersona(persona: UserPersona): AppState {
  return {
    ...emptyState(),
    personaId: persona.id,
    profile: draftFromProfile(persona.profile),
    wizardStep: LAST_WIZARD_STEP,
    furthestStep: LAST_WIZARD_STEP,
    updatedAt: new Date().toISOString(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, maxLength = 40): string {
  return typeof value === "string" ? value.slice(0, maxLength) : "";
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | "" {
  return allowed.includes(value as T) ? (value as T) : "";
}

function integerIn(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value < min || value > max ? null : value;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sanitizeProfile(value: unknown): ProfileDraft {
  if (!isRecord(value)) return emptyProfileDraft();
  const debts: DebtDraft[] = (Array.isArray(value.debts) ? value.debts : [])
    .filter(isRecord)
    .slice(0, INPUT_LIMITS.debts)
    .map((debt, index) => ({
      id: text(debt.id) || `debt-${index}`,
      kind: oneOf(debt.kind, Object.keys(DEBT_KIND_LABELS) as Exclude<DebtDraft["kind"], "">[]),
      monthlyPayment: text(debt.monthlyPayment),
      outstanding: text(debt.outstanding),
      annualRate: text(debt.annualRate),
    }));
  const upcoming: UpcomingDraft[] = (Array.isArray(value.upcoming) ? value.upcoming : [])
    .filter(isRecord)
    .slice(0, INPUT_LIMITS.upcoming)
    .map((item, index) => ({
      id: text(item.id) || `upcoming-${index}`,
      label: text(item.label, 60),
      amount: text(item.amount),
      monthsAway: text(item.monthsAway),
      payFrom: item.payFrom === "income" ? "income" : "savings",
    }));
  return {
    monthlyIncome: text(value.monthlyIncome),
    incomeType: oneOf(value.incomeType, ["salary", "stipend", "freelance", "allowance"] as const),
    incomeStability: oneOf(value.incomeStability, ["steady", "variable", "temporary"] as const),
    lowestMonthlyIncome: text(value.lowestMonthlyIncome),
    essentialExpenses: text(value.essentialExpenses),
    discretionaryExpenses: text(value.discretionaryExpenses),
    hasDebts: oneOf(value.hasDebts, ["yes", "no"] as const),
    debts,
    liquidSavings: text(value.liquidSavings),
    investmentsValue: text(value.investmentsValue),
    monthlyInvesting: text(value.monthlyInvesting),
    hasUpcoming: oneOf(value.hasUpcoming, ["yes", "no"] as const),
    upcoming,
  };
}

function sanitizeGoal(value: unknown): GoalDraft {
  if (!isRecord(value)) return emptyState().goal;
  return {
    type: goalDefinitions.some((goal) => goal.type === value.type) ? (value.type as GoalType) : null,
    targetAmount: text(value.targetAmount),
    horizon: horizonDefinitions.some((item) => item.id === value.horizon)
      ? (value.horizon as TimeHorizon)
      : null,
  };
}

function sanitizeAnswers(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const answers: Record<string, string> = {};
  for (const question of riskQuestions) {
    const selected = value[question.id];
    if (typeof selected !== "string") continue;
    if (question.options.some((option) => option.id === selected)) {
      answers[question.id] = selected;
    }
  }
  return answers;
}

function sanitizeSettings(value: unknown): UserSettings {
  if (!isRecord(value)) return emptyState().settings;
  return {
    targetMonths: integerIn(value.targetMonths, TARGET_MONTHS_LIMITS.min, TARGET_MONTHS_LIMITS.max),
    safetyMarginPercent: integerIn(value.safetyMarginPercent, SAFETY_MARGIN_LIMITS.min * 100, SAFETY_MARGIN_LIMITS.max * 100),
    haircutPercent: integerIn(value.haircutPercent, HAIRCUT_LIMITS.min * 100, HAIRCUT_LIMITS.max * 100),
  };
}

function sanitizeReviews(value: unknown): MonthlyReview[] {
  if (!Array.isArray(value)) return [];
  const reviews: MonthlyReview[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const outcome = oneOf(item.outcome, ["not-ready", "build-foundation", "ready-to-explore"] as const);
    const netCashFlow = finite(item.netCashFlow);
    const emergencySavings = finite(item.emergencySavings);
    const emergencyTarget = finite(item.emergencyTarget);
    const investable = finite(item.investable);
    if (
      typeof item.month !== "string" ||
      !/^\d{4}-\d{2}$/.test(item.month) ||
      !outcome ||
      netCashFlow === null ||
      emergencySavings === null ||
      emergencyTarget === null ||
      investable === null
    ) {
      continue;
    }
    reviews.push({
      month: item.month,
      outcome,
      netCashFlow,
      emergencySavings,
      emergencyTarget,
      coverageMonths: finite(item.coverageMonths),
      investable,
      goalSaved: finite(item.goalSaved),
    });
  }
  return reviews.slice(-REVIEW_LIMIT);
}

function sanitizeChoice(value: unknown): FirewallChoice | null {
  return value === "adjust" || value === "continue" ? value : null;
}

function sanitizeOptionId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return getInvestmentOption(value) ? value : null;
}

function sanitizeComfort(value: unknown): ScenarioComfort | null {
  return value === "exit" || value === "wait" || value === "stay" ? value : null;
}

function sanitizeAmountDraft(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  const parsed = parseWholeNumber(value);
  if (parsed === null || parsed > SIMULATION_AMOUNT_MAX) return "";
  return String(parsed);
}

function sanitizeSavedSimulation(value: unknown): SavedSimulation | null {
  if (!isRecord(value)) return null;
  const optionId = sanitizeOptionId(value.optionId);
  const comfort = sanitizeComfort(value.comfort);
  const allocationPercent = integerIn(value.allocationPercent, 1, 100);
  const amount = integerIn(value.amount, 1, SIMULATION_AMOUNT_MAX);
  if (!optionId || !comfort || allocationPercent === null || amount === null) return null;
  const firewallSignalIds = Array.isArray(value.firewallSignalIds)
    ? value.firewallSignalIds.filter((id): id is string => typeof id === "string").slice(0, 20)
    : [];
  return {
    optionId,
    amount,
    allocationPercent,
    comfort,
    firewallSignalIds,
    firewallChoice: sanitizeChoice(value.firewallChoice),
  };
}

/**
 * Version 1 only held income, essential expenses and savings. Those carry over; everything
 * new stays blank so it is asked for, never assumed to be zero.
 */
function profileFromVersionOne(snapshot: unknown): ProfileDraft {
  if (!isRecord(snapshot)) return emptyProfileDraft();
  return {
    ...emptyProfileDraft(),
    monthlyIncome: text(snapshot.monthlyIncome),
    essentialExpenses: text(snapshot.essentialExpenses),
    liquidSavings: text(snapshot.liquidSavings),
  };
}

export function sanitizeState(value: unknown): AppState | null {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2)) return null;
  const fromOld = value.version === 1;
  const wizardStep = fromOld ? 0 : (integerIn(value.wizardStep, 0, LAST_WIZARD_STEP) ?? 0);
  const furthestStep = fromOld ? 0 : (integerIn(value.furthestStep, 0, LAST_WIZARD_STEP) ?? 0);
  const visited = isRecord(value.visited) ? value.visited : {};
  return {
    version: 2,
    personaId: typeof value.personaId === "string" && getPersona(value.personaId) ? value.personaId : null,
    profile: fromOld ? profileFromVersionOne(value.snapshot) : sanitizeProfile(value.profile),
    goal: sanitizeGoal(value.goal),
    riskAnswers: sanitizeAnswers(value.riskAnswers),
    wizardStep,
    furthestStep: Math.max(wizardStep, furthestStep),
    settings: sanitizeSettings(value.settings),
    contribution: sanitizeAmountDraft(value.contribution),
    visited: {
      plan: visited.plan === true,
      simulate: visited.simulate === true,
      protect: visited.protect === true,
      decide: visited.decide === true,
    },
    reviews: sanitizeReviews(value.reviews),
    goalSaved: sanitizeAmountDraft(value.goalSaved),
    confidenceBaseline: integerIn(value.confidenceBaseline, 1, 5),
    confidenceNow: integerIn(value.confidenceNow, 1, 5),
    selectedOptionId: sanitizeOptionId(value.selectedOptionId),
    simulationAmount: sanitizeAmountDraft(value.simulationAmount),
    allocationPercent: integerIn(value.allocationPercent, 0, 100),
    scenarioComfort: sanitizeComfort(value.scenarioComfort),
    scenarioAcknowledged: value.scenarioAcknowledged === true,
    firewallChoice: sanitizeChoice(value.firewallChoice),
    savedSimulation: sanitizeSavedSimulation(value.savedSimulation),
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : null,
  };
}

export interface StoreSnapshot {
  loaded: boolean;
  /** false when the browser refused to save, so the interface can say so. */
  persisted: boolean;
  state: AppState;
}

const serverSnapshot: StoreSnapshot = { loaded: false, persisted: true, state: emptyState() };
let clientSnapshot: StoreSnapshot | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function loadState(): AppState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getServerSnapshot(): StoreSnapshot {
  return serverSnapshot;
}

export function getClientSnapshot(): StoreSnapshot {
  if (!clientSnapshot) {
    clientSnapshot = { loaded: true, persisted: true, state: loadState() ?? emptyState() };
  }
  return clientSnapshot;
}

/** The single way to change saved answers. Every screen re-reads from the result. */
export function updateState(change: (state: AppState) => AppState): void {
  if (typeof window === "undefined") return;
  const current = getClientSnapshot().state;
  const changed = change(current);
  if (changed === current) return;
  const next: AppState = { ...changed, updatedAt: new Date().toISOString() };
  let persisted = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    persisted = false;
  }
  clientSnapshot = { loaded: true, persisted, state: next };
  emit();
}

export function resetStore(): void {
  if (typeof window === "undefined") return;
  clientSnapshot = { loaded: true, persisted: true, state: emptyState() };
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    clearPrototypeEvents();
  } catch {
    // Storage is unavailable; the in-memory state is already clear.
  }
  emit();
}
