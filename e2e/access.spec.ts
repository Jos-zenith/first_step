import { expect, test, type Page } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  expectNoMisleadingClaims,
  heading,
  openDemo,
  startBlank,
  STEP_HEADINGS,
} from "./helpers";

const ROUTES = ["/", "/understand", "/plan", "/simulate", "/protect", "/decide", "/decide/practice", "/progress"];
const VIEWPORTS = [
  { name: "small phone", width: 320, height: 640 },
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

/** Controls smaller than 44px tall are hard to hit with a thumb. */
async function smallTargets(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".btn, input[type=text], input[type=range], select, .choice, .tabs span")]
      .map((node) => ({ node, box: node.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0 && box.height < 43.5)
      .map(({ node, box }) => `${node.tagName} ${node.className} ${node.id} ${Math.round(box.height)}px`),
  );
}

for (const viewport of VIEWPORTS) {
  test(`${viewport.name} (${viewport.width}px): no sideways scroll on any screen`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openDemo(page, "first-job");
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator("main h1")).toBeVisible();
      await expectNoHorizontalOverflow(page, route);
      expect(await smallTargets(page), route).toEqual([]);
    }
    await page.goto("/understand");
    for (const [index, name] of STEP_HEADINGS.entries()) {
      await page.locator("ol[aria-label=Sections] button").nth(index).click();
      await heading(page, name);
      await expectNoHorizontalOverflow(page, name);
    }
  });
}

test("every screen loads without console errors or misleading claims", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator("main h1")).toBeVisible();
    await expectNoMisleadingClaims(page);
  }
  await openDemo(page, "card-balance");
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator("main h1")).toBeVisible();
    await expectNoMisleadingClaims(page);
  }
  expect(problems).toEqual([]);
});

test("the first step can be completed from the keyboard", async ({ page }) => {
  await startBlank(page);
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  await page.goto("/understand");
  await page.locator("#monthlyIncome").focus();
  await page.keyboard.type("20000");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await heading(page, STEP_HEADINGS[1]);
  await expect(page.locator("main h1")).toBeFocused();
});

test("the old starter address still works and unknown pages explain themselves", async ({ page }) => {
  await page.goto("/starter");
  await expect(page).toHaveURL(/\/understand$/);
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await expect(page.locator("main h1")).toBeVisible();
});
