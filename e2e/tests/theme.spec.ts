import { expect, type Page, test } from "@playwright/test";
import { urls } from "./actors";

const WALLET = `${urls.wallet}/signin`;
const MERCHANT = `${urls.merchant}/signin`;
const BANK = `${urls.bank}/login`;
const APPS = [
  { app: "wallet", url: WALLET },
  { app: "merchant", url: MERCHANT },
  { app: "bank", url: BANK },
];

const toggle = (page: Page) => page.getByRole("button", { name: "Dark mode" });
const expectTheme = (page: Page, theme: "light" | "dark") =>
  expect(page.locator("html")).toHaveAttribute("data-theme", theme);
const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

for (const { app, url } of APPS) {
  test(`the ${app} app follows the device`, async ({ page }) => {
    await page.goto(url);
    await expectTheme(page, "light");
    const light = await background(page);

    await page.emulateMedia({ colorScheme: "dark" });
    await expectTheme(page, "dark");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    expect(await background(page)).not.toBe(light);
  });

  test(`the ${app} app is dark before its code loads`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.route("**/*.js", (route) => route.abort());
    await page.goto(url);
    await expectTheme(page, "dark");
  });
}

test("the choice survives a refresh and reaches every app", async ({
  page,
}) => {
  await page.goto(WALLET);
  await toggle(page).click();
  await expectTheme(page, "dark");
  await page.reload();
  await expectTheme(page, "dark");

  for (const url of [MERCHANT, BANK]) {
    await page.goto(url);
    await expectTheme(page, "dark");
  }
});

test("choosing the device's theme follows the device again", async ({
  page,
}) => {
  await page.goto(WALLET);
  await toggle(page).click();
  await expectTheme(page, "dark");
  await toggle(page).click();
  await expectTheme(page, "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme(page, "dark");
});

test("two quick presses bring the first theme back", async ({ page }) => {
  await page.goto(WALLET);
  await expect(toggle(page)).toBeEnabled();
  await toggle(page).evaluate((button: HTMLElement) => {
    button.click();
    button.click();
  });
  await page.reload();
  await expectTheme(page, "light");
});

test("a page catches up when the device changes while it loads", async ({
  page,
}) => {
  let startLoading = () => {};
  const isReleased = new Promise<void>((resolve) => (startLoading = resolve));
  await page.route("**/*.js", async (route) => {
    await isReleased;
    await route.continue();
  });
  await page.goto(BANK, { waitUntil: "commit" });
  await expectTheme(page, "light");

  await page.emulateMedia({ colorScheme: "dark" });
  startLoading();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await expectTheme(page, "dark");
});
