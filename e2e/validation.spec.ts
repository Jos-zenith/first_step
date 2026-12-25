import { expect, test } from "@playwright/test";
import { enterNumbers, fillIncome, heading, next, startBlank, STEP_HEADINGS } from "./helpers";

test("blank, negative and oversized amounts stay on the step", async ({ page }) => {
  await startBlank(page);
  await next(page);
  await expect(page.getByText("Enter an amount. Use 0 if there is none.")).toBeVisible();
  await expect(page.locator("#monthlyIncome")).toBeFocused();

  await fillIncome(page, { income: "-5" });
  await next(page);
  await expect(page.getByText("Amounts cannot be negative.")).toBeVisible();

  await page.locator("#monthlyIncome").fill("1000001");
  await next(page);
  await expect(page.getByText("Enter an amount up to ₹10,00,000.")).toBeVisible();
  await heading(page, STEP_HEADINGS[0]);
});

test("zero income is accepted, explained, and never produces an amount to invest", async ({ page }) => {
  await enterNumbers(page, { income: "0", essential: "4000", other: "0", savings: "0" });
  await page.goto("/decide");
  await expect(page.getByTestId("outcome")).toHaveText("Not ready yet");
  await expect(page.locator("[data-factor=income]")).toBeVisible();
  await expect(page.locator(".figure-accent .figure-value")).toHaveText("₹0");
  await expect(page.locator("main")).not.toContainText(/NaN|undefined|Infinity/);
});

test("spending above income is shown as a shortfall", async ({ page }) => {
  await enterNumbers(page, { income: "5000", essential: "8000", other: "0", savings: "1000" });
  await page.goto("/plan");
  await expect(page.getByText("Short each month").first()).toBeVisible();
  await expect(page.getByTestId("surplus")).toHaveText("₹3,000");
  await expect(page.getByTestId("investable")).toHaveText("₹0");
});

test("inconsistent entries warn without blocking, and debts are checked", async ({ page }) => {
  await startBlank(page);
  await fillIncome(page, { income: "10000" });
  await next(page);
  await page.locator("#essentialExpenses").fill("15000");
  await page.locator("#discretionaryExpenses").fill("0");
  await expect(page.getByRole("status").filter({ hasText: "higher than your" })).toBeVisible();
  await next(page);
  await page.locator("#hasDebts").getByRole("radio", { name: "Yes" }).check();
  await next(page);
  await expect(page.locator("#debt-0-kind")).toBeFocused();
  await page.locator("#debt-0-kind").selectOption("education");
  await page.locator("#debt-0-monthlyPayment").fill("0");
  await next(page);
  await expect(page.locator("#debt-0-outstanding")).toBeFocused();
  await page.locator("#debt-0-outstanding").fill("200000");
  await next(page);
  await heading(page, STEP_HEADINGS[3]);
});

test("steps that need numbers say what is missing", async ({ page }) => {
  await startBlank(page);
  for (const route of ["/plan", "/simulate", "/protect", "/decide", "/decide/practice"]) {
    await page.goto(route);
    await expect(
      page.getByText("Still needed: income, monthly spending, loans and cards, savings and upcoming expenses."),
      route,
    ).toBeVisible();
  }
});
