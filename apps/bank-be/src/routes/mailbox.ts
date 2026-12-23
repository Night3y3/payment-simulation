import { db } from "@repo/db/client";
import { Router } from "express";

export const mailboxRouter = Router();

mailboxRouter.get("/", async (_req, res) => {
  res.json(
    await db.mailboxMessage.findMany({ orderBy: { id: "desc" }, take: 20 }),
  );
});
