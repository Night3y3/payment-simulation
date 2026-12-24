import { expect, type Page, test } from "@playwright/test";
import {
  createMerchant,
  createWallet,
  deposit,
  createBankAccount,
  urls,
} from "./actors";

const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Inspector" });

const openSql = async (page: Page) => {
  await page.getByRole("button", { name: "Inspect" }).click();
  await inspector(page).getByRole("tab", { name: "SQL" }).click();
};

test("shows the skeleton and the actual query for a tap", async ({ page }) => {
  await createMerchant(page, "Corner Shop");
  await openSql(page);
  const panel = inspector(page);
  await expect(panel.getByText("Tap something on the page")).toBeVisible();

  const main = page.getByRole("main");
  await main.getByLabel("Amount in rupees").fill("80.50");
  await main.getByLabel("What is it for?").fill("Tea for O'Brien");
  await main.getByRole("button", { name: "Create request" }).click();

  const insert = panel.getByRole("article", { name: "Add to PaymentRequest" });
  await expect(insert.locator("code")).toContainText("$2");
  await expect(insert.locator("code")).not.toContainText("8050");
  await expect(insert.getByRole("row", { name: "8050" })).toContainText(
    "₹80.50",
  );
  await panel.getByRole("button", { name: "Actual query" }).click();
  await expect(insert.locator("code")).toContainText("8050");
  await expect(insert.locator("code")).toContainText("'Tea for O''Brien'");
  await expect(insert.locator("code")).not.toContainText("$2");
});

test("follows a deposit from the wallet to the bank and back", async ({
  page,
}) => {
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await openSql(page);
  const panel = inspector(page);
  await deposit(page, "100");

  await expect(panel.getByRole("tab", { name: "SQL" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(
    panel.getByRole("button", { name: "Approve Tap in the bank" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("article", { name: "Change BankAccount" }),
  ).toBeVisible();
  await expect(panel.getByText("All of it was saved together")).toBeVisible();

  await page.route("**/api/inspector*", (route) =>
    route.request().method() === "DELETE" ? route.abort() : route.continue(),
  );
  await panel.getByRole("button", { name: "Clear" }).click();
  await expect(panel.getByText("The app is not responding")).toBeVisible();
  await expect(panel.getByRole("article").first()).toBeVisible();
  await page.unroute("**/api/inspector*");
  await expect(panel.getByText("The app is not responding")).toBeHidden();

  await panel.getByRole("button", { name: "Clear" }).click();
  await expect(panel.getByRole("article")).toHaveCount(0);
});

test("explains a transaction that was undone, and hides passwords", async ({
  page,
}) => {
  await page.goto(`${urls.wallet}/signup`);
  await openSql(page);
  const panel = inspector(page);
  const main = page.getByRole("main");
  const signUp = async () => {
    await page.goto(`${urls.wallet}/signup`);
    await main.getByLabel("Name").fill("Alice again");
    await main.getByLabel("Phone number").fill("1111111111");
    await main.getByLabel("Password").fill("a new password");
    await main.getByRole("button", { name: "Create wallet" }).click();
  };
  await signUp();
  await expect(main.getByText("already exists")).toBeVisible();
  await expect(panel.getByText("none of it was saved")).toBeVisible();
  await expect(panel.getByText("Stopped: An account with this")).toBeVisible();
  await expect(panel.getByRole("row", { name: "password" })).toContainText(
    "hidden",
  );
});
