import { db } from "@repo/db/client";
import { p2pTransfers, users } from "@repo/db/schema";
import { traced } from "@repo/trace";
import { eq, or } from "drizzle-orm";
import { WalletError } from "./errors";
import { assertAmount, postEntry } from "./ledger";

type TransferRequest = {
  fromUserId: number;
  toNumber: string;
  amount: number;
};

export const transfer = traced(
  "transfer",
  "Moves money from one wallet to another",
  async ({ fromUserId, toNumber, amount }: TransferRequest) => {
    assertAmount(amount);

    const parties = await db
      .select({ id: users.id, name: users.name, number: users.number })
      .from(users)
      .where(or(eq(users.id, fromUserId), eq(users.number, toNumber)));
    const sender = parties.find((user) => user.id === fromUserId);
    const recipient = parties.find((user) => user.number === toNumber);
    if (!sender || !recipient) {
      throw new WalletError("No wallet uses this phone number");
    }
    if (sender.id === recipient.id) {
      throw new WalletError("You cannot send money to yourself");
    }

    const entries = [
      {
        userId: sender.id,
        type: "TransferOut" as const,
        amount: -amount,
        description: `To ${recipient.name ?? recipient.number}`,
      },
      {
        userId: recipient.id,
        type: "TransferIn" as const,
        amount,
        description: `From ${sender.name ?? sender.number}`,
      },
      // Both directions lock balances in the same order, so they cannot deadlock
    ].sort((a, b) => a.userId - b.userId);

    await db.transaction(async (tx) => {
      for (const entry of entries) await postEntry(tx, entry);
      await tx.insert(p2pTransfers).values({
        fromUserId: sender.id,
        toUserId: recipient.id,
        amount,
        timestamp: new Date(),
      });
    });

    return { recipient: recipient.name ?? recipient.number };
  },
);
