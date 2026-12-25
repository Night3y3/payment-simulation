import { getSnapshot } from "@repo/practice/server/snapshot";
import { Router } from "express";
import { requireCustomer } from "../auth";
import { wakeScheduler } from "../scheduler";
import { getAccount } from "../services/accounts";
import {
  approvePayment,
  declinePayment,
  getPayment,
  paymentIdSchema,
} from "../services/payments";

export const customerRouter = Router();

customerRouter.use(requireCustomer);

customerRouter.get("/practice", async (_req, res) => {
  const { customerId } = res.locals;
  res.json(await getSnapshot({ app: "bank", customerId }));
});

customerRouter.get("/account", async (_req, res) => {
  res.json(await getAccount(res.locals.customerId));
});

customerRouter.get("/payments/:id", async (req, res) => {
  res.json(await getPayment(paymentIdSchema.parse(req.params.id)));
});

customerRouter.post("/payments/:id/approve", async (req, res) => {
  const id = paymentIdSchema.parse(req.params.id);
  const result = await approvePayment(id, res.locals.customerId);
  wakeScheduler();
  res.json(result);
});

customerRouter.post("/payments/:id/decline", async (req, res) => {
  const id = paymentIdSchema.parse(req.params.id);
  const result = await declinePayment(id, res.locals.customerId);
  wakeScheduler();
  res.json(result);
});
