import { db, requireRow } from "@repo/db/client";
import { isUniqueViolation } from "@repo/db/errors";
import { balances, users } from "@repo/db/schema";
import { WalletError } from "./errors";

type NewUser = { name: string; number: string; passwordHash: string };

export const registerUser = async ({ name, number, passwordHash }: NewUser) => {
  try {
    return await db.transaction(async (tx) => {
      const user = requireRow(
        await tx
          .insert(users)
          .values({ name, number, password: passwordHash })
          .returning({ id: users.id }),
      );
      await tx
        .insert(balances)
        .values({ userId: user.id, amount: 0, locked: 0 });
      return user;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new WalletError("An account with this phone number already exists");
    }
    throw error;
  }
};
