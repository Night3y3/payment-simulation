import { expect, type Page, test } from "@playwright/test";
import { createMerchant, createWallet, urls } from "./actors";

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
  await expect(panel(page).getByText("1 row added")).toBeVisible();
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
  await expect(panel(page).getByText("1 row changed")).toBeVisible();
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
