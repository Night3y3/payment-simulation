import { db } from "@repo/db/client";
import { bankCustomers, mailboxMessages } from "@repo/db/schema";
import { desc, eq, getTableColumns } from "drizzle-orm";
import { Router } from "express";
import { readInboxOwner } from "../auth";

export const mailboxRouter = Router();

mailboxRouter.get("/", async (req, res) => {
  const customerId = readInboxOwner(req);
  if (!customerId) {
    res.json([]);
    return;
  }
  res.json(
    await db
      .select(getTableColumns(mailboxMessages))
      .from(mailboxMessages)
      .innerJoin(
        bankCustomers,
        eq(bankCustomers.email, mailboxMessages.recipient),
      )
      .where(eq(bankCustomers.id, customerId))
      .orderBy(desc(mailboxMessages.id))
      .limit(20),
  );
});
