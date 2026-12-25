import { expect, test } from "@playwright/test";
import { addGoalAndComfort, enterNumbers, heading, next, STEP_HEADINGS } from "./helpers";

const outcome = "[data-testid=outcome]";

test("a new visitor can go through all six steps and every output follows the inputs", async ({ page }) => {
  await enterNumbers(page, { income: "40000", essential: "20000", other: "8000", savings: "30000" });
  await addGoalAndComfort(page);
  await next(page);
  await heading(page, STEP_HEADINGS[5]);
  await page.getByRole("link", { name: "See where my money goes" }).click();

  await heading(page, "Where your money goes each month");
  await expect(page.getByTestId("surplus")).toHaveText("₹12,000");
  await expect(page.getByTestId("investable")).toHaveText("₹0");
  await expect(page.locator("[data-row=emergency-fund]")).toContainText("₹9,600");

  await page.getByRole("link", { name: "Test it against a shock" }).click();
  await heading(page, "Test your finances against a shock");
  await expect(page.getByTestId("shock-headline")).toContainText("₹4,000 left each month, ₹8,000 less");
  await page.getByText("Surprise bill", { exact: false }).first().click();
  await expect(page.getByTestId("shock-headline")).toContainText("could pay it, leaving ₹20,000");

  await page.getByRole("link", { name: "Check my emergency fund" }).click();
  await heading(page, "Your emergency fund");
  await expect(page.getByTestId("coverage")).toHaveText("1.5 months");
  await expect(page.getByTestId("target")).toHaveText("₹60,000");
  await expect(page.getByTestId("time-to-target")).toContainText("about 4 months");

  await page.getByRole("link", { name: "See my assessment" }).click();
  await expect(page.locator(outcome)).toHaveText("Build your foundation");
  await expect(page.locator("[data-step=emergency-fund]")).toContainText("₹30,000 to go");
  await expect(page.locator("[data-factor=emergency]")).toBeVisible();

  // A shorter target changes the result, and changing it back restores it.
  await page.getByRole("link", { name: "emergency target" }).click();
  await page.locator("#target-months").selectOption("1");
  await expect(page.getByTestId("target")).toHaveText("₹20,000");
  await page.getByRole("link", { name: "See my assessment" }).click();
  await expect(page.locator(outcome)).toHaveText("Ready to explore");
  await page.getByRole("link", { name: "emergency target" }).click();
  await page.locator("#target-months").selectOption("3");
  await page.getByRole("link", { name: "See my assessment" }).click();
  await expect(page.locator(outcome)).toHaveText("Build your foundation");

  await page.getByRole("button", { name: "Save this month’s review" }).click();
  await heading(page, "Your progress");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Build your foundation");
  const stages = page.getByRole("navigation", { name: "Your six steps" });
  await expect(stages.getByText("(done)")).toHaveCount(6);

  // Editing one number updates the assessment.
  await stages.getByRole("link", { name: /Understand/ }).click();
  await page.getByRole("button", { name: "4 Savings" }).click();
  await page.locator("#liquidSavings").fill("70000");
  await stages.getByRole("link", { name: /Decide/ }).click();
  await expect(page.locator(outcome)).toHaveText("Ready to explore");
  await expect(page.locator(".figure-accent .figure-value")).toHaveText("₹9,600");
});

const DEMOS = [
  ["student", "Not ready yet", "₹0"],
  ["intern", "Build your foundation", "₹0"],
  ["first-job", "Build your foundation", "₹0"],
  ["higher-income", "Ready to explore", "₹16,000"],
  ["freelancer", "Not ready yet", "₹0"],
  ["card-balance", "Not ready yet", "₹0"],
] as const;

test("each demo person reaches the expected result with reasons and next steps", async ({ page }) => {
  for (const [persona, result, investable] of DEMOS) {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/understand?persona=${persona}`);
    await expect(page.getByText(/You are looking at the fictional/)).toBeVisible();
    await page.goto("/decide");
    await expect(page.locator(outcome), persona).toHaveText(result);
    await expect(page.locator(".figure-accent .figure-value"), persona).toHaveText(investable);
    await expect(page.locator("[data-step]").first(), persona).toBeVisible();
    await expect(page.getByRole("heading", { name: "What this result cannot tell you" })).toBeVisible();
  }
});
