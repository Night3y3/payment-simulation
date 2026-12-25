import { randomInt, randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

const password = "correct horse";

export const urls = {
  bank: process.env.BANK_APP_URL ?? "",
  merchant: process.env.MERCHANT_APP_URL ?? "",
  wallet: process.env.USER_APP_URL ?? "",
};

const randomPhone = () => `9${randomInt(1e9).toString().padStart(9, "0")}`;
const randomEmail = () => `${randomUUID()}@paysim.test`;

export const signInToWallet = async (page: Page, number: string) => {
  await page.getByLabel("Phone number").fill(number);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

export const createWallet = async (page: Page, name: string) => {
  const number = randomPhone();
  await page.goto(`${urls.wallet}/signup`);
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Phone number").fill(number);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create wallet" }).click();
  await expect(page.getByText("Account created")).toBeVisible();
  await signInToWallet(page, number);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  return { number };
};

export const signInToBank = async (page: Page, email: string) => {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

export const createBankAccount = async (page: Page) => {
  const email = randomEmail();
  await page.goto(`${urls.bank}/signup`);
  await page.getByLabel("Full name").fill("Test Customer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill(randomPhone());
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Open account" }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: email })
    .getByRole("link", { name: "Verify email" })
    .click();
  await expect(page.getByText("Email verified")).toBeVisible();
  await signInToBank(page, email);
  const details = page.getByRole("definition");
  await expect(details.first()).toHaveText("₹50,000.00");
  return { email, accountNumber: await details.nth(1).innerText() };
};

export const createMerchant = async (page: Page, name: string) => {
  const email = randomEmail();
  await page.goto(`${urls.merchant}/signup`);
  await page.getByLabel("Business name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Register business" }).click();
  await expect(page.getByText("Account created")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
};

export const startDeposit = async (page: Page, amount: string) => {
  await page.goto(`${urls.wallet}/transfer`);
  await page.getByLabel("Amount in rupees").first().fill(amount);
  await page.getByRole("button", { name: "Continue to" }).click();
  await expect(
    page.getByRole("heading", { name: "Approve this payment?" }),
  ).toBeVisible();
};

export const deposit = async (page: Page, amount: string) => {
  await startDeposit(page, amount);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.waitForURL(`${urls.wallet}/transfer`);
  await expect(page.getByText("Completed")).toBeVisible();
};

export const expectBalance = async (page: Page, balance: string) => {
  await page.goto(`${urls.wallet}/dashboard`);
  await expect(page.getByRole("region", { name: "Balance" })).toContainText(
    balance,
  );
};
