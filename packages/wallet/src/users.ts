import { db, Prisma } from "@repo/db/client";
import { WalletError } from "./errors";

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
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new WalletError("An account with this phone number already exists");
    }
    throw error;
  }
};
