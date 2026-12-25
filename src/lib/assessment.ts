/** Connects saved answers to the engine. Screens call this and never calculate on their own. */
import { assessReadiness } from "@/engine/readiness";
import { withAssumptions } from "@/engine/config";
import { profileFromDraft } from "@/engine/validation";
import type { Assessment, Assumptions, FinancialProfile } from "@/engine/types";
import type { AppState, UserSettings } from "@/types";

export function assumptionsFromSettings(settings: UserSettings): Assumptions {
  return withAssumptions({
    targetMonthsOverride: settings.targetMonths,
    ...(settings.safetyMarginPercent === null ? {} : { safetyMarginRate: settings.safetyMarginPercent / 100 }),
    ...(settings.haircutPercent === null ? {} : { variableIncomeHaircut: settings.haircutPercent / 100 }),
  });
}

export interface AssessedState {
  profile: FinancialProfile;
  assumptions: Assumptions;
  assessment: Assessment;
}

/** null until every required input has been entered. */
export function assessState(state: AppState): AssessedState | null {
  const profile = profileFromDraft(state.profile);
  if (!profile) return null;
  const assumptions = assumptionsFromSettings(state.settings);
  return { profile, assumptions, assessment: assessReadiness(profile, assumptions) };
}
