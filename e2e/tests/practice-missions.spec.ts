import { expect, type Page, test } from "@playwright/test";
import { createWallet } from "./actors";

const missions = (page: Page) => page.getByRole("region", { name: "Missions" });
const press = (page: Page, name: string) =>
  missions(page).getByRole("button", { name }).click();
const verdict = (page: Page) =>
  page.getByRole("region", { name: "Your answer" });
const check = (page: Page) =>
  verdict(page).getByRole("button", { name: "Check my answer" }).click();
const runEditor = (page: Page) =>
  page.getByRole("button", { name: "Run", exact: true }).click();

const startMission = async (page: Page, title: string) => {
  await createWallet(page, "Asha");
  await page.getByRole("button", { name: "Inspect" }).click();
  await page.getByRole("tab", { name: "Practice" }).click();
  await page.getByRole("button", { name: "Fetch real data" }).click();
  await press(page, "Missions");
  await press(page, title);
  await expect(missions(page).getByRole("article")).toContainText(title);
};

test("a mission gives hints, checks the answer and explains it", async ({
  page,
}) => {
  await startMission(page, "Where did the money go?");
  await page.getByRole("textbox", { name: "SQL" }).fill('SELECT 1 AS "one"');
  await runEditor(page);
  await expect(page.getByRole("cell", { name: "1" })).toBeVisible();
  await check(page);
  await expect(verdict(page).getByRole("alert").first()).toBeVisible();
  await press(page, "Hint");
  await expect(missions(page).getByRole("listitem")).toHaveCount(1);

  await press(page, "Show the answer");
  await press(page, "Put it in the editor");
  await runEditor(page);
  await check(page);
  await expect(verdict(page).getByText("Solved. That is")).toBeVisible();
  await expect(
    verdict(page).getByText("How payment companies do it"),
  ).toBeVisible();
  await expect(missions(page).getByText("1 of 10 solved")).toBeVisible();

  await page.getByRole("tab", { name: "Guide" }).click();
  await page.getByRole("tab", { name: "Practice" }).click();
  await expect(verdict(page).getByText("Solved. That is")).toBeVisible();
  await verdict(page).getByRole("button", { name: "Next mission" }).click();
  await expect(missions(page).getByRole("article")).toContainText(
    "Sum up the wallet",
  );
});

test("moving money in a mission shows on the page", async ({ page }) => {
  await startMission(page, "Send money to a friend");
  const balance = page.getByRole("region", { name: "Balance" });
  const before = await balance.innerText();
  await press(page, "Show the answer");
  await press(page, "Put it in the editor");
  await runEditor(page);
  await expect(balance).not.toHaveText(before);
  await check(page);
  await expect(verdict(page).getByText("Solved. That is")).toBeVisible();
});

test("a phone shows the story first, and keeps what was written", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startMission(page, "Where did the money go?");
  const story = missions(page).getByRole("article");
  await expect(story).toBeFocused();
  await expect(story.getByRole("heading")).toBeInViewport();

  const editor = page.getByRole("textbox", { name: "SQL" });
  await editor.fill("SELECT 42");
  await verdict(page).getByRole("button", { name: "Start over" }).click();
  await expect(story).toBeFocused();
  await expect(editor).toHaveText("SELECT 42");

  await page.getByRole("button", { name: /^Tables/ }).click();
  await page.getByRole("button", { name: /^User/ }).click();
  await page.getByRole("button", { name: "See rows" }).click();
  await expect(editor).toContainText("SELECT 42");
  await runEditor(page);
  await expect(
    page.getByRole("columnheader", { name: "number" }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "42", exact: true }),
  ).toBeHidden();

  await press(page, "Leave mission");
  await expect(
    missions(page).getByRole("button", { name: /^Missions/ }),
  ).toBeFocused();
});
