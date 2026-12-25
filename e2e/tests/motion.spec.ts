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

test("the old page is gone before the new one appears", async ({ page }) => {
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      void transition.ready.then(() => {
        const timings = document.getAnimations().flatMap((animation) => {
          const { animationName } = animation as CSSAnimation;
          const { delay, endTime } = animation.effect!.getComputedTiming();
          return [[animationName, { delay, endTime }]];
        });
        Object.assign(window, { timings: Object.fromEntries(timings) });
      });
      return transition;
    };
  });
  await page.goto(`${urls.wallet}/signin`);
  await page.getByRole("link", { name: "Create a wallet" }).click();
  await page.waitForFunction(() => "timings" in window);
  const { oldGoneAt, newStartsAt } = await page.evaluate(() => {
    const { timings } = window as unknown as {
      timings: Record<string, { delay: number; endTime: number }>;
    };
    return {
      oldGoneAt: timings["page-out"]?.endTime,
      newStartsAt: timings["page-in"]?.delay,
    };
  });
  expect(oldGoneAt).toBeGreaterThan(0);
  expect(newStartsAt).toBeGreaterThanOrEqual(oldGoneAt ?? Infinity);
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
