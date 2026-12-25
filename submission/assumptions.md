# Working assumptions

These are prototype assumptions, not claims about real customers or markets. Formulas and decision rules are in the [README](../README.md). Thresholds are in `src/engine/config.ts`.

## Product scope

- The public name is Groww Finora. It is independent and not an official Groww product.
- Results are deterministic and rule-based. Explanations are written from the calculated figures.
- External model services, chat interfaces, embeddings and recommendation models are out of scope.
- No real trading or brokerage execution. Investment options are fictional educational categories.
- Scenarios are not forecasts.

## Judgement calls made in this redesign

- Emergency cover divides by essential expenses **plus loan and card repayments**, because repayments continue when income stops. `countDebtPaymentsAsEssential` turns this off.
- Nothing is shown as free to invest until the emergency target is met. This is stricter than the earlier 90/10, 60/40 and 25/75 splits, which showed an exploration amount with under one month of cover. Those splits and the goal-reserve percentages were removed.
- Net cash flow is no longer floored at ₹0, so a shortfall is shown as a shortfall.
- "When might you need this money?" was removed from the comfort questions, because it measures capacity rather than comfort. Comfort now uses three questions: 0–1 Low, 2–4 Moderate, 5–6 High.
- Age is no longer collected. It did not change any result.
- Goals, comfort questions and confidence scores are optional. None changes the readiness result.

## Inputs

- Money inputs are whole rupees. Commas and a rupee sign are accepted and stripped. Decimals and negative amounts are rejected.
- Interest rates allow two decimals, up to 100%.
- Maximums: monthly figures ₹10,00,000; balances and targets ₹5,00,00,000; upcoming expenses within 60 months; six debts; four upcoming expenses.
- A blank field is missing, not zero.
- Spending above income, and essential costs of ₹0, are accepted with a warning.
- A debt with a ₹0 monthly payment needs a balance.

## Saved data

- Saved state is version 2 under `groww-starter-prototype-v1`.
- A version 1 draft keeps income, essential expenses, liquid savings, goal, comfort answers and practice choices that are still valid. Other figures are asked for again rather than assumed.
- One review is kept per month, up to 24.
- Opening a demo asks first when different numbers are already entered.
