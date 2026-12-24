import { expect, type Page, test } from "@playwright/test";
import { createBankAccount, createWallet, deposit, urls } from "./actors";

interface RecordedCall {
  name: string;
  error?: string;
  children: { kind: string; sql?: string; params?: object[] }[];
}

const startRecording = (page: Page) =>
  page.request.post(`${urls.wallet}/api/inspector`);

const recordings = async (page: Page, app = urls.wallet) => {
  const response = await page.request.get(`${app}/api/inspector`);
  const { traces } = await response.json();
  return traces as { app: string; kind: string; root: RecordedCall }[];
};

test("records a deposit across the wallet and the bank", async ({ page }) => {
  await startRecording(page);
  await createBankAccount(page);
  await createWallet(page, "Asha");
  await deposit(page, "100");

  const taps = (await recordings(page))
    .filter(({ kind }) => kind === "action")
    .map(({ app, root }) => `${app}: ${root.name}`)
    .reverse();
  expect(taps).toEqual([
    "bank: Open account",
    "bank: Verify email",
    "bank: Sign in",
    "wallet: Create wallet",
    "wallet: Sign in",
    "wallet: Continue to the bank",
    "bank: Approve",
  ]);
  expect(await recordings(page, urls.bank)).toEqual(await recordings(page));
  const everything = JSON.stringify(await recordings(page));
  expect(everything).not.toContain("correct horse");
  expect(everything).not.toContain("$2b$");
});

test("says why an action failed", async ({ page }) => {
  await createWallet(page, "Asha");
  await startRecording(page);
  await page.goto(`${urls.wallet}/p2p`);
  await page.getByLabel("Phone number").fill("0000000000");
  await page.getByLabel("Amount in rupees").fill("1");
  await page.getByRole("button", { name: "Send money" }).click();
  await expect(page.getByText("No wallet uses this")).toBeVisible();

  await expect(async () => {
    const [latest] = await recordings(page);
    expect(latest?.root).toMatchObject({
      name: "Send money",
      error: "No wallet uses this phone number",
    });
  }).toPass();
});

test("keeps recordings private to the browser that made them", async ({
  browser,
  page,
}) => {
  const other = await browser.newPage();
  const denied = await other.request.get(`${urls.wallet}/api/inspector`);
  expect(denied.status()).toBe(404);

  await startRecording(page);
  await createWallet(page, "Asha");
  await startRecording(other);
  expect(await recordings(other)).toEqual([]);
  expect((await recordings(page)).length).toBeGreaterThan(0);
  await other.close();
});
