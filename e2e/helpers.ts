import { expect, type Page } from "@playwright/test";

export const STORAGE_KEY = "groww-starter-prototype-v1";
export const EVENTS_KEY = "groww-starter-prototype-events-v1";

export const BANNED_PHRASES = [
  "guaranteed return",
  "best stock",
  "safe investment",
  "you will earn",
  "safest investment",
  "you should definitely buy",
  "this will make you money",
];

export type PersonaId = "student" | "intern" | "first-job" | "higher-income" | "freelancer" | "card-balance";

export const STEP_HEADINGS = [
  "What comes in each month?",
  "What do you spend each month?",
  "Do you owe anything?",
  "What have you saved, and what is coming?",
  "A goal, and how losses feel",
  "Check your numbers",
];

export async function heading(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

export async function startBlank(page: Page) {
  await page.goto("/understand");
  await page.evaluate((keys) => keys.forEach((key) => localStorage.removeItem(key)), [STORAGE_KEY, EVENTS_KEY]);
  await page.reload();
  await heading(page, STEP_HEADINGS[0]);
}

export async function openDemo(page: Page, persona: PersonaId) {
  await startBlank(page);
  await page.goto(`/understand?persona=${persona}`);
  await expect(page.getByText(/You are looking at the fictional/)).toBeVisible();
  await expect(page).toHaveURL(/\/understand$/);
}

export async function next(page: Page) {
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

export type Numbers = {
  income: string;
  stability?: RegExp;
  essential: string;
  other: string;
  savings: string;
};

export async function fillIncome(page: Page, values: Pick<Numbers, "income" | "stability">) {
  await page.locator("#monthlyIncome").fill(values.income);
  await page.getByRole("radio", { name: "Salary", exact: true }).check();
  await page.getByRole("radio", { name: values.stability ?? /About the same each month/ }).check();
}

/** Completes the four required sections and stops on the optional goals step. */
export async function enterNumbers(page: Page, values: Numbers) {
  await startBlank(page);
  await fillIncome(page, values);
  await next(page);
  await heading(page, STEP_HEADINGS[1]);
  await page.locator("#essentialExpenses").fill(values.essential);
  await page.locator("#discretionaryExpenses").fill(values.other);
  await next(page);
  await heading(page, STEP_HEADINGS[2]);
  await page.locator("#hasDebts").getByRole("radio", { name: "No" }).check();
  await next(page);
  await heading(page, STEP_HEADINGS[3]);
  await page.locator("#liquidSavings").fill(values.savings);
  await page.locator("#investmentsValue").fill("0");
  await page.locator("#monthlyInvesting").fill("0");
  await page.locator("#hasUpcoming").getByRole("radio", { name: "No" }).check();
  await next(page);
  await heading(page, STEP_HEADINGS[4]);
}

export async function addGoalAndComfort(page: Page) {
  await page.locator("#type").getByRole("radio", { name: /Travel/ }).check();
  await page.locator("#targetAmount").fill("40000");
  await page.locator("#horizon").getByRole("radio", { name: /1–3 years/ }).check();
  for (const label of [
    "I would feel uncomfortable, but I could wait",
    "Somewhat familiar — I know values can rise and fall",
    "I could keep a smaller amount invested and review it",
  ]) {
    await page.getByRole("radio", { name: label, exact: true }).check();
  }
}

export async function savedState(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), STORAGE_KEY);
}

export async function expectNoMisleadingClaims(page: Page) {
  const text = (await page.locator("body").innerText()).toLowerCase();
  for (const phrase of BANNED_PHRASES) {
    expect(text, `rendered page contains “${phrase}”`).not.toContain(phrase);
  }
}

export async function expectNoHorizontalOverflow(page: Page, label: string) {
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(widths.scroll, `${label} scrolls sideways`).toBeLessThanOrEqual(widths.client + 1);
}
