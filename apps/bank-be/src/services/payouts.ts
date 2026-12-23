import { db, Prisma } from "@repo/db/client";
import type { CreatePayout } from "@repo/shared/bank-contract";
import { config } from "../config";
import { HttpError } from "../errors";
import { postToAccount } from "./accounts";
import { enqueueEvent, reviveDeliveries } from "./outbox";

const isDuplicateReference = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

const resubmitPayout = async ({
  reference,
  accountNumber,
  amount,
}: CreatePayout) => {
  const existing = await db.bankPayout.findFirst({
    where: { reference, accountNumber, amount },
  });
  if (!existing) {
    throw new HttpError(409, "This reference was used for another payout");
  }
  await reviveDeliveries(reference);
};

export const createPayout = async (payout: CreatePayout) => {
  const { reference, accountNumber, amount } = payout;
  try {
    await db.$transaction(async (tx) => {
      const { id } = await tx.bankPayout.create({
        data: { ...payout, status: "Settled" },
      });
      const credited = await postToAccount(
        tx,
        { accountNumber },
        amount,
        "From PaySim Wallet",
      );
      if (!credited) {
        await tx.bankPayout.update({
          where: { id },
          data: { status: "Rejected" },
        });
      }
      await enqueueEvent(
        tx,
        credited
          ? { type: "payout.settled", data: { reference, amount } }
          : {
              type: "payout.failed",
              data: { reference, amount, reason: "Bank account not found" },
            },
        config.payoutSettlementDelayMs,
      );
    });
  } catch (error) {
    if (!isDuplicateReference(error)) throw error;
    await resubmitPayout(payout);
  }
};
