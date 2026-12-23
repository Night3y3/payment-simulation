import { createBankClient } from "@repo/shared/bank-client";

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

export const DEPOSIT_RETURN_URL = `${requireEnv("USER_APP_URL")}/transfer`;

export const BANK_NAME = "Passbook Bank";

export const bank = createBankClient(
  requireEnv("BANK_API_URL"),
  requireEnv("BANK_API_KEY"),
);
