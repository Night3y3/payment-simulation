import { expect, type Page, test } from "@playwright/test";
import { createBankAccount, createWallet, deposit, urls } from "./actors";

const inspector = (page: Page) =>
  page.getByRole("complementary", { name: "Inspector" });

const openFlow = async (page: Page) => {
  await page.getByRole("button", { name: "Inspect" }).click();
  await inspector(page).getByRole("tab", { name: "Flow" }).click();
};

test("follows a deposit through every service", async ({ page }) => {
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await openFlow(page);
  const panel = inspector(page);
  await deposit(page, "100");

  await panel.getByRole("button", { name: "Tell the wallet" }).click();
  for (const step of [
    "approvePayment()",
    "enqueueEvent()",
    "In the webhook handler",
    "settleDeposit()",
    "postEntry()",
  ]) {
    await expect(panel.getByText(step, { exact: true })).toBeVisible();
  }

  await panel.getByRole("button", { name: "Continue to the bank" }).click();
  await expect(panel.getByText("bank.createPayment()")).toBeVisible();
  await expect(panel.getByText("In the bank", { exact: true })).toBeVisible();
  await expect(panel.getByText("POST /api/gateway/payments")).toBeVisible();

  await panel.getByRole("button", { name: "Add to BankPayment" }).click();
  await expect(panel.getByRole("article")).toContainText("10000");
});

test("shows where a tap stopped", async ({ page }) => {
  await createWallet(page, "Asha");
  await page.goto(`${urls.wallet}/p2p`);
  await openFlow(page);
  const main = page.getByRole("main");
  await main.getByLabel("Phone number").fill("2222222222");
  await main.getByLabel("Amount in rupees").fill("5");
  await main.getByRole("button", { name: "Send money" }).click();

  const panel = inspector(page);
  await expect(panel.getByText("updateBalance()").first()).toBeVisible();
  await expect(panel.getByText("nothing changed")).toBeVisible();
  await expect(panel.getByText("Undo the transaction")).toBeVisible();
  await expect(
    panel.getByText("Stopped: Insufficient balance").first(),
  ).toBeVisible();
});
