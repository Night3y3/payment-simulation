import { expect, type Page, test } from "@playwright/test";
import { urls } from "./actors";

const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Inspector" });

test("the inspector slides away before it is gone", async ({ page }) => {
  await page.goto(`${urls.wallet}/signin`);
  await page.getByRole("button", { name: "Inspect" }).click();
  await inspector(page).getByRole("button", { name: "Close" }).click();
  await expect(inspector(page)).toHaveCSS("animation-name", "inspector-out");
  await expect(inspector(page)).toHaveCount(0);
});

test("nothing moves for people who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${urls.wallet}/signin`);
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(inspector(page)).toBeVisible();
  const longest = await inspector(page).evaluate((panel) =>
    Math.max(
      ...[panel, ...panel.querySelectorAll("*")].flatMap((element) => {
        const { animationDuration, transitionDuration } =
          getComputedStyle(element);
        return `${animationDuration},${transitionDuration}`
          .split(",")
          .map(parseFloat);
      }),
    ),
  );
  expect(longest).toBeLessThan(0.001);
});
