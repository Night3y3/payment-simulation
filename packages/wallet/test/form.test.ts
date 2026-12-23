import type { BankClient } from "@repo/shared/bank-client";
import { expect, it, vi } from "vitest";
import { sendToBank } from "../src/form";

const withdrawal = {
  reference: "reference",
  accountNumber: "123456789012",
  amount: 50_000,
};

const bankWith = (submitPayout: BankClient["submitPayout"]) =>
  ({ submitPayout }) as BankClient;

it("says the money is on hold when the bank cannot be reached", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const bank = bankWith(() => {
    throw new Error("connection refused");
  });
  expect(await sendToBank(bank, withdrawal)).toEqual({
    success: expect.stringContaining("on hold") as string,
  });
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

it("says the money is on its way once the bank accepts", async () => {
  const bank = bankWith(async () => "accepted");
  expect(await sendToBank(bank, withdrawal)).toEqual({
    success: expect.stringContaining("on its way") as string,
  });
});
