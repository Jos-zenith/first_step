# Groww Finora

Understand your financial readiness before making your first investment.

An independent educational prototype for students, interns and first-job earners in India. It is not an official Groww product, is not affiliated with Groww, gives no investment advice and executes no transactions.

## What it does

A person enters their numbers once. Everything after that is calculated from them by fixed rules, and waiting is a normal result.

| Step | Route | Question it answers |
| --- | --- | --- |
| Understand | `/understand` | What comes in, goes out, is owed, is saved and is coming up? |
| Plan | `/plan` | Where does each rupee go, and what is actually free? |
| Simulate | `/simulate` | What would a pay cut, a surprise bill, a market fall, higher costs or a gap in income do? |
| Protect | `/protect` | How many months would my savings last, and when would I reach my target? |
| Decide | `/decide` | Not ready yet, build your foundation, or ready to explore? Why, and what next? |
| Progress | `/progress` | What changed since last month? |

`/decide/practice` lets someone try a hypothetical choice among four fictional options and pauses them when it does not fit. `/starter`, the old address, redirects to `/understand`.

Six fictional demo people are available from the landing page.

## Formulas

| Figure | Formula |
| --- | --- |
| Planning income | Steady or temporary: income as entered. Variable: the lowest recent month, or the average less 25% if not given |
| Debt repayments | Sum of the monthly payments on each debt |
| Net cash flow | Planning income − essential expenses − other spending − debt repayments (can be negative) |
| Essential monthly cost | Essential expenses + debt repayments |
| Debt burden | Debt repayments ÷ planning income |
| Held for upcoming expenses | Expenses due within 12 months and paid from savings, soonest first, up to the savings available |
| Monthly set-aside | Sum of (uncovered amount ÷ months away, rounded up) for expenses due within 12 months |
| Emergency savings | Liquid savings − amount held for upcoming expenses |
| Emergency coverage | Emergency savings ÷ essential monthly cost (not calculated when the cost is ₹0) |
| Emergency target | Essential monthly cost × target months |
| Flexible cash | Net cash flow − monthly set-aside − SIPs already running, never below ₹0 |
| Allocatable cash | Flexible cash − a 20% safety margin |
| Months to target | Gap ÷ monthly contribution, rounded up |

**No double counting.** Essential and other spending exclude EMIs and card bills. Repayments are entered once, per debt. Money held for upcoming bills is part of liquid savings and is subtracted before it can count as emergency money. Investments are never counted as emergency money.

**Missing is not zero.** A blank field stops the calculation and names what is missing.

## Decision rules

Allocatable cash is assigned in this order: the first month of emergency money, then extra repayment on high-interest debt, then the rest of the emergency fund. An amount is shown as free to invest only when the result is "Ready to explore", rounded down to the nearest ₹100. It is an upper limit, not a suggestion.

**Not ready yet** if any one of these is true:

- planning income is ₹0
- net cash flow is ₹0 or less
- any debt is at 14% a year or more. With no rate entered, card, pay-later and personal loan balances are treated as high-interest
- repayments are 40% of income or more
- emergency savings cover less than one month
- an upcoming expense needs more each month than is left over

**Build your foundation** if none of those, but any of these:

- the emergency fund is below target
- essential costs are ₹0, so cover cannot be measured
- SIPs and set-asides add up to more than the surplus
- less than ₹500 a month is free and nothing is being invested yet

**Ready to explore** otherwise.

Shown as cautions, without changing the result: variable or temporary income, repayments from 30% to 40%, a loan not yet being repaid, a missing interest rate, a set-aside that is needed, and investing while the basics are incomplete.

Comfort with losses (three optional questions) is reported separately as risk tolerance. It never changes the result or the amount. Capacity comes only from the numbers.

## Assumptions

Every threshold lives in [`src/engine/config.ts`](src/engine/config.ts). They are working assumptions for education, not universal rules.

| Assumption | Default | Changeable in the app |
| --- | --- | --- |
| Emergency target, steady income | 3 months | Yes, 1 to 12 months |
| Emergency target, variable or temporary income | 6 months | Yes, 1 to 12 months |
| Starter cushion | 1 month | No |
| Safety margin | 20% of flexible cash | Yes, 0% to 50% |
| Variable-income reduction when no lowest month is given | 25% | Yes, 10% to 50% |
| High-interest rate | 14% a year | No |
| Debt burden caution and limit | 30% and 40% | No |
| Upcoming-expense window | 12 months | No |
| Minimum free room | ₹500 a month | No |

## Project layout

```
src/engine/      Calculations, rules, explanations, shocks and input validation. No React, no storage.
src/lib/         Saved state, journey progress, practice pauses, formatting
src/components/  Screens and form controls
src/app/         Routes and the design tokens (globals.css)
src/data/        Fictional demo people, goals, options and questions
tests/           Unit tests
e2e/             Browser tests
```

The engine is deterministic: the same inputs and assumptions always give the same result, and every explanation is written from the calculated figures. No model or external service is involved.

## Design tokens

Forest and Ivory, defined in [`src/app/globals.css`](src/app/globals.css).

| Token | Value | Token | Value |
| --- | --- | --- | --- |
| Primary | `#173F35` | Sage | `#9AAA91` |
| Primary dark | `#102D27` | Text | `#202B27` |
| Accent | `#B99A63` | Border | `#E3E7DF` |
| Background | `#F6F5EF` | Success | `#357A58` |
| Surface | `#FFFFFF` | Warning | `#B77B35` |
| Secondary surface | `#EAEDE5` | Danger | `#B94A48` |

Small secondary text uses `#55615A` instead of the palette's `#748078`, warning text uses `#845521`, and control outlines use `#7F8B82`, so that they meet WCAG AA contrast. Headings are set in Manrope, body text in Inter, and money in tabular figures.

## Privacy

No account, database or environment variables. Answers stay in this browser's `localStorage` under `groww-starter-prototype-v1`, with a local event log under `groww-starter-prototype-events-v1` (visible at `/progress?events=1`). "Start over" removes both. Nothing the person types is sent anywhere.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Fonts are fetched once at build time and served by the app, so a build needs network access.

## Tests

```bash
npm test           # engine, state and copy checks (node:test)
npm run lint
npx playwright install chromium   # first time only
npm run test:e2e   # browser tests
```

Results of the last run are in [`submission/evals-used.md`](submission/evals-used.md).

## Known limitations

- Figures are self-reported and are not checked against any statement.
- Insurance cover, dependants, taxes and employer benefits are not assessed.
- One debt rate threshold is used for every kind of debt.
- Months-to-target assumes no interest and a constant monthly contribution.
- Shocks are applied one at a time and are not forecasts.
- Data lives in one browser. There is no sync, export or backup.
- English only, and rupees only.

## Before this could be used for real

- Review of the rules, thresholds and wording by a qualified, SEBI-registered adviser, and a legal view on whether any output counts as regulated advice
- Usability research with first-time earners, including whether the three results are understood as intended
- A formal accessibility audit with screen-reader testing on real devices
- Testing on Safari, Firefox and low-end Android phones
- A privacy notice, and consent and security design if data ever leaves the device
- Error monitoring and a way to version the rules, so a past result can be explained
