import { Prisma } from "@repo/db/client";

export class WalletError extends Error {
  override name = "WalletError";
}

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";
