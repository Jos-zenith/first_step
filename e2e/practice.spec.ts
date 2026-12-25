import { expect, test, type Page } from "@playwright/test";
import { addGoalAndComfort, heading, openDemo, savedState } from "./helpers";

async function choose(page: Page, option: string, amount: string, percent: string) {
  await page.getByRole("radio", { name: new RegExp(`^${option}`) }).check();
  await page.locator("#simulation-amount").fill(amount);
  await page.locator("#allocation-percent").fill(percent);
}

const save = (page: Page) => page.getByRole("button", { name: "Save this practice choice" }).click();

async function readyDemoWithGoal(page: Page) {
  await openDemo(page, "higher-income");
  await page.getByRole("button", { name: "5 Goals" }).click();
  await addGoalAndComfort(page);
  await page.goto("/decide/practice");
  await heading(page, "Practise a choice");
}

test("a fall is shown in rupees and a concentrated choice pauses before saving", async ({ page }) => {
  await readyDemoWithGoal(page);
  await choose(page, "Balanced Basket", "5000", "100");
  await expect(page.getByText("If ₹5,000 temporarily fell 20%, the value would be ₹4,000.")).toBeVisible();
  await expect(page.locator('[data-signal^="concentration"]')).toBeVisible();

  await page.getByRole("radio", { name: "I would be uncomfortable but wait" }).check();
  await save(page);
  await expect(page.locator(".field-error")).toContainText("Adjust my choice");
  await page.getByRole("button", { name: "Continue with this practice" }).click();
  await expect(page.locator("#scenario-acknowledgement")).toBeFocused();
  await page.locator("#scenario-acknowledgement").check();
  await save(page);
  await expect(page.getByText(/Saved practice: Balanced Basket, ₹5,000, 100% share\. Pauses recorded: \d/)).toBeVisible();
  expect((await savedState(page)).savedSimulation).toMatchObject({ amount: 5000, allocationPercent: 100 });
});

test("an amount above the monthly room raises a pause", async ({ page }) => {
  await readyDemoWithGoal(page);
  await choose(page, "Stability Bucket", "20000", "50");
  await expect(page.locator('[data-signal="above-affordable"]')).toBeVisible();
  await page.locator("#simulation-amount").fill("16000");
  await expect(page.locator('[data-signal="above-affordable"]')).toHaveCount(0);
});

test("a zero amount or share cannot be saved", async ({ page }) => {
  await readyDemoWithGoal(page);
  await choose(page, "Stability Bucket", "0", "40");
  await save(page);
  await expect(page.getByText("Enter an amount above ₹0.")).toBeVisible();
  await expect(page.locator("#simulation-amount")).toBeFocused();
  await page.locator("#simulation-amount").fill("2000");
  await page.locator("#allocation-percent").fill("0");
  await save(page);
  await expect(page.getByText("Set a share above 0%.")).toBeVisible();
  expect((await savedState(page)).savedSimulation).toBeNull();
});

test("someone who is not ready is told so, and saving needs goal and comfort answers", async ({ page }) => {
  await openDemo(page, "card-balance");
  await page.goto("/decide/practice");
  await expect(page.getByText("Your assessment says “Not ready yet”.")).toBeVisible();
  await choose(page, "Stability Bucket", "2000", "40");
  await expect(page.locator('[data-signal="not-ready"]')).toBeVisible();
  await save(page);
  await expect(page.locator("#starter-flow-link")).toBeFocused();
  expect((await savedState(page)).savedSimulation).toBeNull();
});
