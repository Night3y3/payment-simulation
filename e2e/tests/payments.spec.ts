import { expect, test } from "@playwright/test";
import {
  createBankAccount,
  createMerchant,
  createWallet,
  deposit,
  expectBalance,
  startDeposit,
  urls,
} from "./actors";

test("deposit is credited after the bank approves it", async ({ page }) => {
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await deposit(page, "1250.50");
  await expectBalance(page, "₹1,250.50");

  await page.goto(urls.bank);
  await expect(page.getByRole("definition").first()).toHaveText("₹48,749.50");
});

test("declined deposit leaves both balances alone", async ({ page }) => {
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await startDeposit(page, "500");
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByText("Declined at the bank")).toBeVisible();
  await expectBalance(page, "₹0.00");
});

test("withdrawal is held, then paid to the bank account", async ({ page }) => {
  const { accountNumber } = await createBankAccount(page);
  await createWallet(page, "Asha");
  await deposit(page, "1000");

  await page.getByLabel("Amount in rupees").last().fill("400");
  await page.getByLabel("Bank account number").fill(accountNumber);
  await page.getByRole("button", { name: "Withdraw to bank" }).click();
  await expect(page.getByText("on its way")).toBeVisible();
  await expect(page.getByText("₹600.00 available")).toBeVisible();
  await expect(page.getByText("Completed")).toHaveCount(2);

  await expectBalance(page, "₹600.00");
  await page.goto(urls.bank);
  await expect(page.getByRole("definition").first()).toHaveText("₹49,400.00");
});

test("withdrawal to an unknown account is returned", async ({ page }) => {
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await deposit(page, "1000");

  await page.getByLabel("Amount in rupees").last().fill("400");
  await page.getByLabel("Bank account number").fill("000000000000");
  await page.getByRole("button", { name: "Withdraw to bank" }).click();
  await expect(page.getByText("Bank account not found")).toBeVisible();
  await expectBalance(page, "₹1,000.00");
});

test("transfer moves money between wallets", async ({ page, browser }) => {
  const recipientPage = await browser.newPage();
  const { number } = await createWallet(recipientPage, "Bilal");
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await deposit(page, "1000");

  await page.goto(`${urls.wallet}/p2p`);
  const send = async (amount: string) => {
    await page.getByLabel("Phone number").fill(number);
    await page.getByLabel("Amount in rupees").fill(amount);
    await page.getByRole("button", { name: "Send money" }).click();
  };
  await send("-100");
  await expect(page.getByText("Enter an amount between")).toBeVisible();
  await send("1000.01");
  await expect(page.getByText("Insufficient balance")).toBeVisible();
  await send("250");
  await expect(page.getByText("Sent ₹250.00 to Bilal")).toBeVisible();

  await expectBalance(page, "₹750.00");
  await expectBalance(recipientPage, "₹250.00");
  await expect(recipientPage.getByText("From Asha")).toBeVisible();
});

test("customer pays a merchant through a shared link", async ({
  page,
  browser,
}) => {
  const merchantPage = await browser.newPage();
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
  await expect(page.getByRole("button", { name: "Pay" })).toHaveCount(0);

  await expect(merchantPage.getByText("Paid", { exact: true })).toBeVisible();
  await expect(merchantPage.getByText("₹80.00").first()).toBeVisible();
});

test("signed-out visitors return to the page they asked for", async ({
  page,
}) => {
  await page.goto(`${urls.wallet}/transactions`);
  await expect(page).toHaveURL(/\/signin\?callbackUrl=%2Ftransactions/);
  await page.getByLabel("Phone number").fill("1111111111");
  await page.getByLabel("Password").fill("alice123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
});

test("bank statement shows amounts on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await createBankAccount(page);
  await expect(page.getByRole("listitem")).toContainText("+₹50,000.00");
});

test("unknown payment link explains what happened", async ({ page }) => {
  await createWallet(page, "Asha");
  await page.goto(`${urls.wallet}/pay/${crypto.randomUUID()}`);
  await expect(
    page.getByRole("heading", { name: "We could not find that page" }),
  ).toBeVisible();
});

test("merchant sees why a closed request cannot be cancelled", async ({
  page,
}) => {
  await createMerchant(page, "Kettle Lane");
  await page.getByLabel("Amount in rupees").fill("80");
  await page.getByLabel("What is it for?").fill("Tea");
  await page.getByRole("button", { name: "Create request" }).click();
  await expect(page.getByText("Waiting for payment")).toBeVisible();

  // Hidden tabs do not refresh, so this one goes stale
  await page.evaluate(() =>
    Object.defineProperty(document, "hidden", { value: true }),
  );
  const secondTab = await page.context().newPage();
  await secondTab.goto(urls.merchant);
  await secondTab.getByRole("button", { name: "Cancel request" }).click();
  await expect(secondTab.getByText("Cancelled")).toBeVisible();
  await page.getByRole("button", { name: "Cancel request" }).click();
  await expect(page.getByText("no longer open")).toBeVisible();
});
