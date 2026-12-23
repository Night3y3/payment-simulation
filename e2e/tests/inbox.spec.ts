import { expect, test } from "@playwright/test";
import { createBankAccount, urls } from "./actors";

test("another browser cannot see your verification mail", async ({
  page,
  browser,
}) => {
  await createBankAccount(page);
  await page.goto(`${urls.bank}/inbox`);
  await expect(page.getByRole("listitem")).toHaveCount(1);

  const stranger = await browser.newPage();
  await stranger.goto(`${urls.bank}/inbox`);
  await expect(stranger.getByText("No messages for you yet")).toBeVisible();
});
