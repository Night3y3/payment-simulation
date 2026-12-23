import { db } from "@repo/db/client";
import { WalletError } from "./errors";
import { assertAmount, postEntry } from "./ledger";

type TransferRequest = {
  fromUserId: number;
  toNumber: string;
  amount: number;
};

export const transfer = async ({
  fromUserId,
  toNumber,
  amount,
}: TransferRequest) => {
  assertAmount(amount);

  const users = await db.user.findMany({
    where: { OR: [{ id: fromUserId }, { number: toNumber }] },
    select: { id: true, name: true, number: true },
  });
  const sender = users.find((user) => user.id === fromUserId);
  const recipient = users.find((user) => user.number === toNumber);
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

  await db.$transaction(async (tx) => {
    for (const entry of entries) await postEntry(tx, entry);
    await tx.p2pTransfer.create({
      data: {
        fromUserId: sender.id,
        toUserId: recipient.id,
        amount,
        timestamp: new Date(),
      },
    });
  });

  return { recipient: recipient.name ?? recipient.number };
};
