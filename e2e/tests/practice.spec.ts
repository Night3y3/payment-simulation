import { expect, type Page, test } from "@playwright/test";
import {
  createBankAccount,
  createMerchant,
  createWallet,
  expectBalance,
  urls,
} from "./actors";

const panel = (page: Page) =>
  page.getByRole("complementary", { name: "Inspector" });

const startPractice = async (page: Page) => {
  await page.getByRole("button", { name: "Inspect" }).click();
  await panel(page).getByRole("tab", { name: "Practice" }).click();
  await panel(page).getByRole("button", { name: "Fetch real data" }).click();
  await expect(
    panel(page).getByRole("button", { name: "Run", exact: true }),
  ).toBeVisible();
};

const runSql = async (page: Page, sql: string) => {
  await panel(page).getByRole("textbox", { name: "SQL" }).fill(sql);
  await panel(page).getByRole("button", { name: "Run", exact: true }).click();
};

test("SQL runs on a copy that a refresh wipes", async ({ page }) => {
  await createWallet(page, "Asha");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.postData() ?? "");
  });
  await startPractice(page);
  await runSql(
    page,
    `INSERT INTO "User" ("name", "number", "password")
    VALUES ('Practice friend', '1', 'x')`,
  );
  await expect(
    panel(page).getByRole("heading", { name: "1 row added" }),
  ).toBeVisible();
  await runSql(page, `SELECT "name" FROM "User" ORDER BY "id"`);
  await expect(panel(page).getByRole("cell")).toHaveText([
    "Asha",
    "Practice friend",
  ]);
  expect(sent.join()).not.toContain("Practice friend");

  await page.reload();
  await panel(page).getByRole("button", { name: "Fetch real data" }).click();
  await runSql(page, `SELECT "name" FROM "User"`);
  await expect(panel(page).getByRole("cell")).toHaveText(["Asha"]);
});

test("asks before dropping changes", async ({ page }) => {
  await createWallet(page, "Asha");
  await startPractice(page);
  await runSql(page, `UPDATE "User" SET "name" = 'Changed'`);
  await expect(
    panel(page).getByRole("heading", { name: "1 row changed" }),
  ).toBeVisible();
  await panel(page).getByRole("button", { name: "Fetch real data" }).click();
  await panel(page).getByRole("button", { name: "Drop my changes" }).click();
  await runSql(page, `SELECT "name" FROM "User"`);
  await expect(panel(page).getByRole("cell")).toHaveText(["Asha"]);
});

test("explains a mistake and shows where it is", async ({ page }) => {
  await createWallet(page, "Asha");
  await startPractice(page);
  await runSql(page, "SELECT *\nFROM LedgerEntry");
  await expect(
    panel(page).getByText('Write "LedgerEntry", with the double quotes'),
  ).toBeVisible();
  await expect(
    panel(page).getByRole("button", { name: "Go to line 2" }),
  ).toBeVisible();
});

test("a merchant practises on their own data", async ({ page }) => {
  await createMerchant(page, "Tea Stall");
  await startPractice(page);
  await runSql(page, `SELECT "name" FROM "Merchant"`);
  await expect(panel(page).getByRole("cell")).toHaveText(["Tea Stall"]);
});

test("signed-out visitors are asked to sign in", async ({ page }) => {
  await page.goto(`${urls.bank}/login`);
  await page.getByRole("button", { name: "Inspect" }).click();
  await panel(page).getByRole("tab", { name: "Practice" }).click();
  await panel(page).getByRole("button", { name: "Fetch real data" }).click();
  await expect(panel(page).getByText("Sign in to practise.")).toBeVisible();
});

const balance = (page: Page) => page.getByRole("region", { name: "Balance" });

const PRACTICE_NOTICE = "You are practising on a copy.";

test("the wallet follows the copy, and the real balance stays", async ({
  page,
}) => {
  await createWallet(page, "Asha");
  await startPractice(page);
  await runSql(
    page,
    `BEGIN;
    UPDATE "Balance" SET "amount" = 250000, "locked" = 50000;
    INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
      SELECT "userId", 'Deposit', 300000, 300000, 'Practice salary' FROM "Balance";
    COMMIT;`,
  );
  await expect(balance(page)).toContainText("₹2,500.00");
  await expect(balance(page)).toContainText("₹500.00 held");
  await expect(
    page.getByRole("main").getByText("Practice salary"),
  ).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "History" }).click();
  await expect(
    page.getByRole("main").getByText("Practice salary"),
  ).toBeVisible();
  await nav.getByRole("link", { name: "Send" }).click();
  await expect(page.getByText("₹2,500.00 available")).toBeVisible();

  await page.getByLabel("Phone number").fill("1111111111");
  await page.getByLabel("Amount in rupees").fill("5");
  await page.getByRole("button", { name: "Send money" }).click();
  await expect(page.getByText(PRACTICE_NOTICE)).toBeVisible();

  await panel(page).getByRole("button", { name: "Stop practising" }).click();
  await panel(page).getByRole("button", { name: "Drop my changes" }).click();
  await expect(page.getByText("₹0.00 available")).toBeVisible();
  await expectBalance(page, "₹0.00");
});

test("keeps the page when the copy cannot be read", async ({ page }) => {
  await createWallet(page, "Asha");
  await startPractice(page);
  await runSql(page, `DELETE FROM "Balance"`);
  await expect(
    panel(page).getByText("The page could not read your copy"),
  ).toBeVisible();
  await expect(balance(page)).toContainText("₹0.00");
  await page.getByRole("link", { name: "History" }).click();
  await expect(
    panel(page).getByText("The page could not read your copy"),
  ).toBeHidden();
  await page.getByRole("link", { name: "Overview" }).click();
  await runSql(
    page,
    `INSERT INTO "Balance" ("userId", "amount", "locked")
    SELECT "id", 700, 0 FROM "User"`,
  );
  await expect(balance(page)).toContainText("₹7.00");
  await expect(
    panel(page).getByText("The page could not read your copy"),
  ).toBeHidden();
});

test("merchant and bank pages follow their copies", async ({ page }) => {
  await createMerchant(page, "Tea Stall");
  await startPractice(page);
  await runSql(
    page,
    `INSERT INTO "PaymentRequest" ("id", "merchantId", "amount", "description")
    SELECT gen_random_uuid(), "id", 12300, 'Practice order' FROM "Merchant"`,
  );
  const request = page.getByRole("listitem").filter({
    hasText: "Practice order",
  });
  await expect(request).toContainText("₹123.00");
  await request.getByRole("button", { name: "Cancel request" }).click();
  await expect(request.getByText(PRACTICE_NOTICE)).toBeVisible();

  await createBankAccount(page);
  await panel(page).getByRole("button", { name: "Fetch real data" }).click();
  await runSql(page, `UPDATE bank."BankAccount" SET "balance" = 4200`);
  await expect(page.getByRole("definition").first()).toHaveText("₹42.00");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in to Passbook Bank" }),
  ).toBeVisible();
  await expect(
    panel(page).getByRole("button", { name: "Fetch real data" }),
  ).toBeVisible();
});

test("says what was kept when an error follows a COMMIT", async ({ page }) => {
  await createWallet(page, "Asha");
  await startPractice(page);
  await runSql(
    page,
    `BEGIN; UPDATE "Balance" SET "amount" = 900; COMMIT;
    SELECT nope`,
  );
  await expect(
    panel(page).getByText("What you committed before the error was kept"),
  ).toBeVisible();
  await expect(
    panel(page).getByRole("button", { name: "Go to line 2" }),
  ).toBeVisible();
  await expect(balance(page)).toContainText("₹9.00");
  await panel(page).getByRole("button", { name: "Stop practising" }).click();
  await expect(
    panel(page).getByRole("button", { name: "Drop my changes" }),
  ).toBeVisible();
});

test("signing out while the copy loads does not bring it back", async ({
  page,
}) => {
  await createBankAccount(page);
  await page.getByRole("button", { name: "Inspect" }).click();
  await panel(page).getByRole("tab", { name: "Practice" }).click();
  const start = panel(page).getByRole("button", { name: "Fetch real data" });
  await start.click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(start).toBeEnabled();
  await page.waitForTimeout(5_000);
  await expect(start).toBeVisible();
});

test("suggests table names while typing", async ({ page }) => {
  await createWallet(page, "Asha");
  await startPractice(page);
  const editor = panel(page).getByRole("textbox", { name: "SQL" });
  await editor.fill("");
  await editor.pressSequentially("SELECT * FROM Ledg");
  await page.getByRole("option", { name: "LedgerEntry" }).click();
  await panel(page).getByRole("button", { name: "Run", exact: true }).click();
  await expect(
    panel(page).getByRole("heading", { name: /rows?$/ }),
  ).toBeVisible();
});
