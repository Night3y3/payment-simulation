import { db } from "@repo/db/client";
import { isUniqueViolation } from "@repo/db/errors";
import { bankAccounts, bankPayouts } from "@repo/db/schema";
import type { CreatePayout } from "@repo/shared/bank-contract";
import { traced } from "@repo/trace";
import { and, eq } from "drizzle-orm";
import { config } from "../config";
import { HttpError } from "../errors";
import { postToAccount } from "./accounts";
import { enqueueEvent, reviveDeliveries } from "./outbox";

const resubmitPayout = async ({
  reference,
  accountNumber,
  amount,
}: CreatePayout) => {
  const isSamePayout = await db.$count(
    bankPayouts,
    and(
      eq(bankPayouts.reference, reference),
      eq(bankPayouts.accountNumber, accountNumber),
      eq(bankPayouts.amount, amount),
    ),
  );
  if (!isSamePayout) {
    throw new HttpError(409, "This reference was used for another payout");
  }
  await reviveDeliveries(reference);
};

export const createPayout = traced(
  "createPayout",
  "Pays money into an account, once per reference",
  async (payout: CreatePayout) => {
    const { reference, accountNumber, amount } = payout;
    try {
      await db.transaction(async (tx) => {
        await tx.insert(bankPayouts).values({ ...payout, status: "Settled" });
        const credited = await postToAccount(
          tx,
          eq(bankAccounts.accountNumber, accountNumber),
          amount,
          "From PaySim Wallet",
        );
        if (!credited) {
          await tx
            .update(bankPayouts)
            .set({ status: "Rejected" })
            .where(eq(bankPayouts.reference, reference));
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
      if (!isUniqueViolation(error)) throw error;
      await resubmitPayout(payout);
    }
  },
);
