import { expect, test } from "@playwright/test";
import {
  EVENTS_KEY,
  fillIncome,
  heading,
  next,
  openDemo,
  savedState,
  startBlank,
  STEP_HEADINGS,
  STORAGE_KEY,
} from "./helpers";

test("answers and the current step survive a reload", async ({ page }) => {
  await startBlank(page);
  await fillIncome(page, { income: "18000" });
  await next(page);
  await page.locator("#essentialExpenses").fill("9000");
  await expect.poll(async () => (await savedState(page))?.profile.essentialExpenses).toBe("9000");
  await page.reload();
  await heading(page, STEP_HEADINGS[1]);
  await expect(page.locator("#essentialExpenses")).toHaveValue("9000");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator("#monthlyIncome")).toHaveValue("18000");
});

test("Start over clears this app’s data and nothing else", async ({ page }) => {
  await openDemo(page, "student");
  await page.evaluate(() => localStorage.setItem("unrelated-app-key", "keep-me"));
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Keep them" }).click();
  expect((await savedState(page)).personaId).toBe("student");

  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Clear saved answers" }).click();
  await heading(page, STEP_HEADINGS[0]);
  await expect(page.locator("#monthlyIncome")).toHaveValue("");
  await page.reload();
  await expect(page.locator("#monthlyIncome")).toHaveValue("");
  const left = await page.evaluate(
    ([events]) => [localStorage.getItem(events), localStorage.getItem("unrelated-app-key")],
    [EVENTS_KEY] as const,
  );
  expect(left[0] ?? "").not.toContain("snapshot_completed");
  expect(left[1]).toBe("keep-me");
});

test("opening a demo asks before replacing numbers already entered", async ({ page }) => {
  await startBlank(page);
  await page.locator("#monthlyIncome").fill("12345");
  await page.goto("/understand?persona=intern");
  await page.getByRole("button", { name: "Keep my numbers" }).click();
  await expect(page.locator("#monthlyIncome")).toHaveValue("12345");
  await page.goto("/understand?persona=intern");
  await page.getByRole("button", { name: "Replace with the demo" }).click();
  await expect(page.getByText("You are looking at the fictional Intern demo.")).toBeVisible();
});

test("an earlier version’s saved answers carry over without inventing figures", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        snapshot: { age: "23", monthlyIncome: "35000", essentialExpenses: "20000", liquidSavings: "40000" },
        goal: { type: "travel", targetAmount: "20000", horizon: "1-3-years" },
        riskAnswers: {},
        wizardStep: 3,
        furthestStep: 3,
      }),
    );
  }, STORAGE_KEY);
  await page.goto("/understand");
  await expect(page.locator("#monthlyIncome")).toHaveValue("35000");
  await page.goto("/decide");
  await expect(page.getByText(/Still needed:/)).toBeVisible();
});

test("unreadable saved data falls back to an empty start", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((key) => localStorage.setItem(key, "{not json"), STORAGE_KEY);
  await page.goto("/understand");
  await heading(page, STEP_HEADINGS[0]);
  await expect(page.locator("#monthlyIncome")).toHaveValue("");
});
