/** Goal and comfort answers. Money inputs are validated in the engine. */
import { goalDefinitions, horizonDefinitions } from "@/data/goals";
import { riskQuestions } from "@/data/riskQuestions";
import { INPUT_LIMITS, type FieldErrors } from "@/engine/validation";
import { formatRupees, parseWholeNumber } from "@/lib/money";
import type { Goal, GoalDraft } from "@/types";

export type { FieldErrors };

export function goalIsBlank(draft: GoalDraft): boolean {
  return !draft.type && !draft.horizon && draft.targetAmount.trim() === "";
}

export function validateGoalFields(draft: GoalDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (!draft.type || !goalDefinitions.some((goal) => goal.type === draft.type)) {
    errors.type = "Choose a goal.";
  }
  const raw = draft.targetAmount.trim();
  const amount = parseWholeNumber(raw);
  if (raw === "") {
    errors.targetAmount = "Enter a target amount above ₹0.";
  } else if (amount === null) {
    errors.targetAmount = "Use digits only, in whole rupees.";
  } else if (amount < 1) {
    errors.targetAmount = "Enter a target amount above ₹0.";
  } else if (amount > INPUT_LIMITS.total) {
    errors.targetAmount = `Enter an amount up to ${formatRupees(INPUT_LIMITS.total)}.`;
  }
  if (!draft.horizon || !horizonDefinitions.some((horizon) => horizon.id === draft.horizon)) {
    errors.horizon = "Choose a time horizon.";
  }
  return errors;
}

export function goalFromDraft(draft: GoalDraft): Goal | null {
  if (Object.keys(validateGoalFields(draft)).length > 0 || !draft.type || !draft.horizon) {
    return null;
  }
  return {
    type: draft.type,
    targetAmount: parseWholeNumber(draft.targetAmount) as number,
    horizon: draft.horizon,
  };
}

export function validateRiskAnswers(answers: Record<string, string>): FieldErrors {
  const errors: FieldErrors = {};
  for (const question of riskQuestions) {
    const selected = answers[question.id];
    const known = question.options.some((option) => option.id === selected);
    if (!known) {
      errors[question.id] = "Choose the answer that feels closest.";
    }
  }
  return errors;
}
