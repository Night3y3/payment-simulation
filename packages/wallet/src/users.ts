import { db } from "@repo/db/client";
import { isUniqueViolation, WalletError } from "./errors";

type NewUser = { name: string; number: string; passwordHash: string };

export const registerUser = async ({ name, number, passwordHash }: NewUser) => {
  try {
    return await db.user.create({
      data: {
        name,
        number,
        password: passwordHash,
        balance: { create: { amount: 0, locked: 0 } },
      },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new WalletError("An account with this phone number already exists");
    }
    throw error;
  }
};
