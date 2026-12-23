import { createBankClientFromEnv } from "@repo/shared/bank-client";

const { USER_APP_URL } = process.env;
if (!USER_APP_URL) throw new Error("USER_APP_URL is not set");

export const DEPOSIT_RETURN_URL = `${USER_APP_URL}/transfer`;

export const bank = createBankClientFromEnv();
