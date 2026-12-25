import { expect, type Page, test } from "@playwright/test";
import {
  createBankAccount,
  createWallet,
  signInToBank,
  signInToWallet,
  urls,
} from "./actors";

const openPractice = async (page: Page, sql: string) => {
  await page.getByRole("button", { name: "Inspect" }).click();
  await page.getByRole("tab", { name: "Practice" }).click();
  await page.getByRole("button", { name: "Fetch real data" }).click();
  await page.getByRole("textbox", { name: "SQL" }).fill(sql);
  await page.getByRole("button", { name: "Run", exact: true }).click();
};

for (const path of [
  `${urls.wallet}/signin`,
  `${urls.merchant}/signin`,
  `${urls.bank}/login`,
]) {
  test(`${path} makes room for an open inspector before its code loads`, async ({
    page,
  }) => {
    const roomForPanel = () =>
      page.evaluate(() => getComputedStyle(document.body).paddingRight);
    await page.goto(path);
    expect(await roomForPanel()).toBe("0px");
    await page.getByRole("button", { name: "Inspect" }).click();
    await expect(
      page.getByRole("complementary", { name: "Inspector" }),
    ).toBeVisible();
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map(({ finished }) => finished)),
    );
    const room = await roomForPanel();
    expect(room).not.toBe("0px");

    await page.route(/\.js(\?|$)/, (route) => route.abort());
    await page.reload();
    expect(await roomForPanel()).toBe(room);
  });
}

test("the bank keeps a page until the next one is ready and loads it once", async ({
  page,
}) => {
  await createBankAccount(page);
  await expect(page.getByRole("heading", { name: "Statement" })).toBeVisible();

  let requests = 0;
  let answer = () => {};
  const isAnswered = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/mailbox", async (route) => {
    requests++;
    await isAnswered;
    await route.continue();
  });
  const isRequested = page.waitForRequest("**/api/mailbox");
  await page.getByRole("link", { name: "Simulated inbox" }).click();
  await isRequested;
  await expect(page.getByRole("heading", { name: "Statement" })).toBeVisible();
  answer();
  await expect(
    page.getByRole("heading", { name: "Simulated inbox" }),
  ).toBeVisible();
  expect(requests).toBe(1);
});

test("signing in to the bank goes back to the page that asked for it", async ({
  page,
}) => {
  const { email } = await createBankAccount(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(`${urls.bank}/login`);
  const path = "/pay/00000000-0000-4000-8000-000000000000";
  await page.goto(`${urls.bank}${path}`);
  await expect(page).toHaveURL(/\/login\?from=/);
  await signInToBank(page, email);
  await expect(page).toHaveURL(`${urls.bank}${path}`);
});

test("signing in to the bank never leaves the bank", async ({ page }) => {
  const { email } = await createBankAccount(page);
  for (const target of [
    "https://example.com/",
    "/\\example.com/",
    "http://[",
  ]) {
    await page.goto(`${urls.bank}/login?from=${encodeURIComponent(target)}`);
    await signInToBank(page, email);
    await expect(page).toHaveURL(`${urls.bank}/`);
  }
});

test("a repeated return address uses the first one", async ({ page }) => {
  const { number } = await createWallet(page, "Asha");
  await page.context().clearCookies();
  await page.goto(
    `${urls.wallet}/signin?callbackUrl=%2Fp2p&callbackUrl=%2Ftransactions`,
  );
  await signInToWallet(page, number);
  await expect(page).toHaveURL(`${urls.wallet}/p2p`);
});

test("closing the inspector in one tab frees its space in the other", async ({
  page,
}) => {
  await createBankAccount(page);
  await page.getByRole("button", { name: "Inspect" }).click();
  const other = await page.context().newPage();
  await other.goto(urls.bank);
  await other.getByRole("button", { name: "Close" }).click();
  await other.close();

  await page.getByRole("link", { name: "Simulated inbox" }).click();
  await expect(page.getByRole("button", { name: "Inspect" })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("padding-right", "0px");
});

test("the sign in form shows before its code loads", async ({ page }) => {
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto(`${urls.wallet}/signin`);
  await expect(page.getByLabel("Phone number")).toBeVisible();
  const submit = page.getByRole("button", { name: "Sign in" });
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveCSS("opacity", "1");
});

test("an error stays while the form is sent again", async ({ page }) => {
  await createWallet(page, "Asha");
  await page.goto(`${urls.wallet}/p2p`);
  await page.getByLabel("Phone number").fill("0000000000");
  await page.getByLabel("Amount in rupees").fill("1");
  const submit = page.getByRole("button", { name: "Send money" });
  const error = page.getByRole("main").getByRole("alert");
  await submit.click();
  await expect(error).toBeVisible();

  let answer = () => {};
  const isAnswered = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/p2p", async (route) => {
    await isAnswered;
    await route.continue();
  });
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(error).toBeVisible();
  answer();
  await expect(submit).toBeEnabled();
});

test("a page opened while practising never shows the real amount", async ({
  page,
}) => {
  await createWallet(page, "Asha");
  await openPractice(page, 'UPDATE "Balance" SET "amount" = 99900;');
  await expect(page.getByRole("main")).toContainText("₹999.00");

  await page.evaluate(() => {
    const seen = Object.assign(window, { amounts: new Set<string>() }).amounts;
    const watch = () => {
      const text = document.querySelector("main")?.innerText ?? "";
      for (const [amount] of text.matchAll(/₹[\d,.]+(?= available)/g)) {
        seen.add(amount);
      }
      requestAnimationFrame(watch);
    };
    watch();
  });
  await page.getByRole("link", { name: "Send", exact: true }).click();
  await expect(page.getByText("₹999.00 available")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => [
        ...(window as unknown as { amounts: Set<string> }).amounts,
      ]),
    )
    .toEqual(["₹999.00"]);
});

test("older history follows the practice copy", async ({ page }) => {
  await createWallet(page, "Asha");
  await page.getByRole("link", { name: "History" }).click();
  await openPractice(
    page,
    `INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
     SELECT "userId", 'Deposit', 100, "amount", 'Practice ' || n
     FROM "Balance", generate_series(1, 60) AS n;`,
  );
  const main = page.getByRole("main");
  await expect(main).toContainText("Practice 60");
  await main.getByRole("link", { name: "Show older" }).click();
  await expect(main).not.toContainText("Practice 60");
  await expect(main).toContainText("Practice 40");
});
