import { randomInt } from "node:crypto";
import { expect, test } from "@playwright/test";
import { urls } from "./actors";

test("repeated wrong passwords are blocked", async ({ page }) => {
  const number = `6${randomInt(1e9).toString().padStart(9, "0")}`;
  await page.goto(`${urls.wallet}/signin`);
  await page.getByLabel("Phone number").fill(number);
  await page.getByLabel("Password").fill("wrong password");
  const signIn = page.getByRole("button", { name: "Sign in" });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await signIn.click();
    await expect(page.getByText("password is incorrect")).toBeVisible();
    await expect(signIn).toBeEnabled();
  }
  await signIn.click();
  await expect(page.getByText("Too many attempts")).toBeVisible();
});
