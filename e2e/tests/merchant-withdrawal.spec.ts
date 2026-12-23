import { expect, test } from "@playwright/test";
import {
  createBankAccount,
  createMerchant,
  createWallet,
  deposit,
  urls,
} from "./actors";

test("merchant withdraws what a customer paid", async ({ page, browser }) => {
  const merchantPage = await browser.newPage();
  const { accountNumber } = await createBankAccount(merchantPage);
  await createMerchant(merchantPage, "Kettle Lane");
  await merchantPage.getByLabel("Amount in rupees").fill("80");
  await merchantPage.getByLabel("What is it for?").fill("Two masala chai");
  await merchantPage.getByRole("button", { name: "Create request" }).click();
  const link = await merchantPage
    .getByRole("link", { name: "Payment page" })
    .getAttribute("href");

  await createBankAccount(page);
  await createWallet(page, "Asha");
  await deposit(page, "100");
  await page.goto(link ?? "");
  await page.getByRole("button", { name: "Pay ₹80.00" }).click();
  await expect(page.getByText("Paid. The merchant has")).toBeVisible();

  await merchantPage.goto(`${urls.merchant}/withdraw`);
  await merchantPage.getByLabel("Amount in rupees").fill("50");
  await merchantPage.getByLabel("Bank account number").fill(accountNumber);
  await merchantPage.getByRole("button", { name: "Withdraw to bank" }).click();
  await expect(merchantPage.getByText("₹50.00 held")).toBeVisible();
  await expect(merchantPage.getByText("Completed")).toBeVisible();
  await expect(
    merchantPage.getByRole("region", { name: "Balance" }),
  ).toContainText("₹30.00");

  await merchantPage.goto(urls.bank);
  await expect(merchantPage.getByRole("definition").first()).toHaveText(
    "₹50,050.00",
  );
});
