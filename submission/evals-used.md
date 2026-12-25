# Evals used

A result is recorded only after the command finished. Run on 24 December 2026, Windows 11, Node 24.11.1, Next.js 16.3.8.

## Results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests before the redesign | `npm test` | PASS, 64 of 64 |
| Unit tests after the redesign | `npm test` | **PASS**, 88 of 88 |
| Lint | `npm run lint` | **PASS**, no errors |
| Type check of the app | `npx tsc --noEmit` | **PASS** |
| Production build | `npm run build` | **PASS**, all routes static |
| Browser tests, production server | `npx playwright test` with `npm start` running | **PASS**, 23 of 23 |
| Browser tests, dev server | `npm run test:e2e` | **PASS**, 23 of 23 |

## Ten readiness scenarios

`tests/readiness-scenarios.test.mts`. Each checks the figures, the result, the explanation and the next step. Expected figures were worked out from the documented rules.

| # | Scenario | Key figures | Result |
| --- | --- | --- | --- |
| 1 | Student, low income, no emergency savings | ₹1,000 surplus, 0 months cover | Not ready yet |
| 2 | Intern, positive cash flow, limited savings | ₹5,000 surplus, 1.25 of 6 months | Build your foundation |
| 3 | Stable salary, manageable expenses | ₹12,000 surplus, ₹13,000 gap | Build your foundation |
| 4 | High income, excessive debt | Repayments 42% of income | Not ready yet |
| 5 | Negative cash flow | ₹3,000 short | Not ready yet |
| 6 | Large savings with a large expense due | ₹2,50,000 held back, 2 months cover | Build your foundation |
| 7 | Unstable freelance income | Planned on ₹20,000 rather than the ₹60,000 average | Not ready yet |
| 8 | Zero income | Debt burden not calculated | Not ready yet |
| 9 | High-interest debt with a full emergency fund | 42% card balance | Not ready yet |
| 10 | Sufficient reserves, positive cash flow | ₹16,000 free to invest | Ready to explore |

## Other unit tests

- formulas, and boundaries of each threshold at and just past the line
- 3,000 generated profiles checked against the safety rules: nothing is shown as free to invest unless the result is ready, cash flow is positive, there is no high-interest debt and the emergency target is met
- every shock, including on 300 generated profiles
- input validation, saved-state cleaning and version 1 migration
- practice pauses, comfort bands, downside arithmetic, review history, and a source check for promise phrases

## Browser tests

| File | Covers |
| --- | --- |
| `journey.spec.ts` | All six steps from blank, outputs following input changes, the six demo results |
| `validation.spec.ts` | Blank, negative, oversized, zero income, overspending, debts, missing numbers |
| `persistence.spec.ts` | Reload, Start over, demo replacement, version 1 data, corrupt data |
| `practice.spec.ts` | Downside figures, pauses, saving and refusals |
| `access.spec.ts` | No sideways scroll and 44px controls at 320, 390, 768 and 1280px; console errors; keyboard start; old address and 404 |

## Not run

Safari, Firefox, real phones, screen readers, and an automated accessibility scanner.
