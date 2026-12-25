import { expect, test } from "@playwright/test";
import { urls } from "./actors";

test("forms wait for the page to load before they can be sent", async ({
  page,
}) => {
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto(`${urls.wallet}/signup`);
  await expect(
    page.getByRole("button", { name: "Create wallet" }),
  ).toBeDisabled();
  await page.getByLabel("Password").fill("correct horse");
  await page.getByLabel("Password").press("Enter");
  await expect(page).toHaveURL(`${urls.wallet}/signup`);
});
