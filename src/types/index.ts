import type { FinancialProfile, Outcome } from "@/engine/types";
import type { ProfileDraft } from "@/engine/validation";

export interface UserPersona {
  id: string;
  code: string;
  name: string;
  summary: string;
  profile: FinancialProfile;
}

export type GoalType =
  | "emergency-buffer"
  | "laptop"
  | "travel"
  | "higher-studies"
  | "long-term-wealth";

export type TimeHorizon =
  | "under-1-year"
  | "1-3-years"
  | "3-5-years"
  | "5-plus-years";

export interface Goal {
  type: GoalType;
  targetAmount: number;
  horizon: TimeHorizon;
}

export interface GoalDraft {
  type: GoalType | null;
  targetAmount: string;
  horizon: TimeHorizon | null;
}

export interface RiskQuestionOption {
  id: string;
  label: string;
  score: number;
}

export interface RiskQuestion {
  id: string;
  prompt: string;
  help?: string;
  options: RiskQuestionOption[];
}

export type RiskLevel = "low" | "moderate" | "high";

export interface RiskFactor {
  questionId: string;
  prompt: string;
  answerId: string;
  answerLabel: string;
  points: number;
  maxPoints: number;
}

export interface RiskProfile {
  level: RiskLevel;
  score: number;
  maxScore: number;
  factors: RiskFactor[];
  summary: string;
  bandRule: string;
}

export interface InvestmentOption {
  id: string;
  name: string;
  risk: RiskLevel;
  diversified: boolean;
  purpose: string;
  description: string;
  illustrates: string;
  whatCouldGoWrong: string;
}

export interface RiskScenario {
  id: string;
  label: string;
  changePercent: number;
  startingAmount: number;
  scenarioValue: number;
  rupeeChange: number;
  isForecast: false;
  note: string;
}

export type FirewallSeverity = "info" | "caution" | "strong";

export interface FirewallSignal {
  id: string;
  severity: FirewallSeverity;
  title: string;
  reason: string;
  explanation: string;
  possibleAdjustment: string;
}

export interface AllocationChoice {
  optionId: string;
  percent: number;
}

export type JourneyStage =
  | "understand"
  | "plan"
  | "simulate"
  | "protect"
  | "decide"
  | "progress";

export type FirewallChoice = "adjust" | "continue";

export type ScenarioComfort = "exit" | "wait" | "stay";

export interface SavedSimulation {
  optionId: string;
  amount: number;
  allocationPercent: number;
  comfort: ScenarioComfort;
  firewallSignalIds: string[];
  firewallChoice: FirewallChoice | null;
}

/** One saved monthly check-in. Only recorded when the person asks for it. */
export interface MonthlyReview {
  /** Calendar month, YYYY-MM. */
  month: string;
  outcome: Outcome;
  netCashFlow: number;
  emergencySavings: number;
  emergencyTarget: number;
  coverageMonths: number | null;
  investable: number;
  goalSaved: number | null;
}

/** Assumptions the person has changed. null means the default. */
export interface UserSettings {
  targetMonths: number | null;
  safetyMarginPercent: number | null;
  haircutPercent: number | null;
}

export type VisitedStage = "plan" | "simulate" | "protect" | "decide";

export interface AppState {
  version: 2;
  personaId: string | null;
  profile: ProfileDraft;
  goal: GoalDraft;
  riskAnswers: Record<string, string>;
  wizardStep: number;
  furthestStep: number;
  settings: UserSettings;
  /** Monthly amount typed on the Protect page. Blank uses the suggested amount. */
  contribution: string;
  visited: Record<VisitedStage, boolean>;
  reviews: MonthlyReview[];
  goalSaved: string;
  confidenceBaseline: number | null;
  confidenceNow: number | null;
  selectedOptionId: string | null;
  simulationAmount: string;
  allocationPercent: number | null;
  scenarioComfort: ScenarioComfort | null;
  scenarioAcknowledged: boolean;
  firewallChoice: FirewallChoice | null;
  savedSimulation: SavedSimulation | null;
  updatedAt: string | null;
}
