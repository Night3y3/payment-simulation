import { expect, type Page, test } from "@playwright/test";
import { createWallet } from "./actors";

const panel = (page: Page) =>
  page.getByRole("complementary", { name: "Inspector" });
const button = (page: Page, name: string) =>
  panel(page).getByRole("button", { name, exact: true });
const editor = (page: Page) =>
  panel(page).getByRole("textbox", { name: "SQL" });

const openTab = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Inspect" }).click();
  await panel(page).getByRole("tab", { name }).click();
};

test("a table explains itself and shows its rows", async ({ page }) => {
  await createWallet(page, "Asha");
  await openTab(page, "Practice");
  await button(page, "Fetch real data").click();
  await expect(editor(page)).toBeVisible();

  const tables = panel(page).getByRole("button", { name: /^Tables/ });
  await expect(tables).toHaveAttribute("aria-expanded", "false");
  await tables.click();
  const ledger = panel(page).getByRole("button", { name: /^LedgerEntry/ });
  await ledger.click();
  const columns = panel(page).getByRole("list", {
    name: "Columns of LedgerEntry",
  });
  await expect(columns).toContainText("Links to User.id");
  await expect(columns).toContainText("One of OpeningBalance, Deposit");

  await panel(page).getByRole("button", { name: /^User/ }).click();
  await expect(ledger).toHaveAttribute("aria-expanded", "false");
  await expect(columns).toBeHidden();

  await button(page, "See rows").click();
  await expect(editor(page)).toHaveText(
    'SELECT * FROM "User" ORDER BY "id" DESC LIMIT 20;',
  );
  await button(page, "Run").click();
  await expect(
    panel(page).getByRole("cell", { name: "Asha", exact: true }),
  ).toBeVisible();
});

test("a recorded query can be tried on the copy", async ({ page }) => {
  await createWallet(page, "Asha");
  await openTab(page, "SQL");
  await expect(
    panel(page).getByText("Tap something on the page"),
  ).toBeVisible();
  await page.reload();
  const query = panel(page).getByRole("article", { name: "Read Balance" });
  await expect(query.first().locator("code")).toContainText("$1");
  await query.first().getByRole("button", { name: "Try it" }).click();

  await expect(
    panel(page).getByRole("tab", { name: "Practice" }),
  ).toBeFocused();
  await expect(panel(page).getByText("Your query is waiting")).toBeVisible();
  await button(page, "Fetch real data").click();
  await expect(editor(page)).toContainText('from "Balance"');
  await expect(editor(page)).not.toContainText("$1");
  await button(page, "Run").click();
  await expect(
    panel(page).getByRole("heading", { name: "1 row" }),
  ).toBeVisible();
});
