import { db } from "@repo/db/client";
import { Router } from "express";
import { readInboxOwner } from "../auth";

export const mailboxRouter = Router();

mailboxRouter.get("/", async (req, res) => {
  const customerId = readInboxOwner(req);
  const customer =
    customerId &&
    (await db.bankCustomer.findUnique({
      where: { id: customerId },
      select: { email: true },
    }));
  if (!customer) {
    res.json([]);
    return;
  }
  res.json(
    await db.mailboxMessage.findMany({
      where: { recipient: customer.email },
      orderBy: { id: "desc" },
      take: 20,
    }),
  );
});
