import { expect, type Page, test } from "@playwright/test";
import {
  createBankAccount,
  createMerchant,
  createWallet,
  urls,
} from "./actors";

const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Inspector" });

const openInspector = (page: Page) =>
  page.getByRole("button", { name: "Inspect" }).click();

const closeInspector = (page: Page) =>
  inspector(page).getByRole("button", { name: "Close" }).click();

const expectGuide = async (page: Page, title: string) => {
  const panel = inspector(page);
  await expect(panel.getByRole("heading", { name: title })).toBeVisible();
  const keys = panel.getByRole("listitem");
  const missing = keys.filter({ has: page.locator("[aria-disabled=true]") });
  await expect(
    missing.filter({ hasNotText: "Not on the page now" }),
  ).toHaveCount(0);
  const present = keys.filter({ has: page.locator("[aria-disabled=false]") });
  await expect(async () => {
    const pins = await page.locator(".inspector-pin").count();
    expect(pins).toBeGreaterThan(0);
    expect(pins).toBe(await present.count());
  }).toPass();
};

test("every wallet page explains its controls", async ({ page }) => {
  await page.goto(`${urls.wallet}/signin`);
  await openInspector(page);
  await expectGuide(page, "Sign in to your wallet");
  await page.goto(`${urls.wallet}/signup`);
  await expectGuide(page, "Create a wallet");

  await closeInspector(page);
  await createWallet(page, "Asha");
  await openInspector(page);
  for (const [path, title] of [
    ["dashboard", "Overview"],
    ["p2p", "Send money"],
    ["transfer", "Bank transfers"],
    ["transactions", "History"],
    ["pay/00000000-0000-4000-8000-000000000000", "Pay a merchant"],
  ] as const) {
    await page.goto(`${urls.wallet}/${path}`);
    await expectGuide(page, title);
  }
});

test("every merchant page explains its controls", async ({ page }) => {
  await page.goto(`${urls.merchant}/signin`);
  await openInspector(page);
  await expectGuide(page, "Sign in to your business");
  await page.goto(`${urls.merchant}/signup`);
  await expectGuide(page, "Register a business");
  await closeInspector(page);
  await createMerchant(page, "Corner Shop");
  await openInspector(page);
  await expectGuide(page, "Payments");
  await expect(inspector(page)).toContainText("Not on the page now");

  const main = page.getByRole("main");
  await main.getByLabel("Amount in rupees").fill("80");
  await main.getByLabel("What is it for?").fill("Tea");
  await main.getByRole("button", { name: "Create request" }).click();
  await expect(inspector(page)).not.toContainText("Not on the page now");
  await expectGuide(page, "Payments");
  await page.getByRole("link", { name: "Withdraw" }).click();
  await expectGuide(page, "Withdraw to your bank");
});

test("every bank page explains its controls, and the guide stays open between apps", async ({
  page,
}) => {
  await page.goto(`${urls.bank}/login`);
  await openInspector(page);
  await expectGuide(page, "Sign in to Passbook Bank");
  await page.goto(`${urls.bank}/signup`);
  await expectGuide(page, "Open an account");
  await closeInspector(page);
  await createBankAccount(page);
  await openInspector(page);
  await expectGuide(page, "Account");
  await page.goto(`${urls.bank}/inbox`);
  await expectGuide(page, "Simulated inbox");

  await closeInspector(page);
  await createWallet(page, "Asha");
  await openInspector(page);
  await page.goto(`${urls.wallet}/transfer`);
  const main = page.getByRole("main");
  await main.getByLabel("Amount in rupees").first().fill("100");
  await main.getByRole("button", { name: "Continue to" }).click();
  await expectGuide(page, "Approve a payment");
  await main.getByRole("button", { name: "Decline" }).click();
  await expectGuide(page, "Bank transfers");
});

test("an entry points at its control", async ({ page }) => {
  await page.goto(`${urls.wallet}/signin`);
  await openInspector(page);
  await inspector(page)
    .getByRole("button", { name: "Create a wallet" })
    .click();
  const outline = await page.locator(".inspector-outline").boundingBox();
  const link = await page
    .getByRole("main")
    .getByRole("link", { name: "Create a wallet" })
    .boundingBox();
  expect(Math.abs((outline?.y ?? 0) + 4 - (link?.y ?? 99))).toBeLessThan(2);
});

test("works from the keyboard", async ({ page }) => {
  await page.goto(`${urls.wallet}/signin`);
  const launcher = page.getByRole("button", { name: "Inspect" });
  await launcher.press("Enter");
  await expect(page.getByRole("tab", { name: "Guide" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(inspector(page)).toBeHidden();
  await expect(launcher).toBeFocused();
  await page.reload();
  await expect(launcher).toBeVisible();
});
