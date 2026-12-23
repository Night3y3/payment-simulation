import { Router } from "express";
import { z } from "zod";
import { requireCustomer } from "../auth";
import { wakeScheduler } from "../scheduler";
import { getAccount } from "../services/accounts";
import {
  approvePayment,
  declinePayment,
  getPayment,
} from "../services/payments";

const paymentId = z.string().uuid("This payment does not exist");

export const customerRouter = Router();

customerRouter.use(requireCustomer);

customerRouter.get("/account", async (_req, res) => {
  res.json(await getAccount(res.locals.customerId));
});

customerRouter.get("/payments/:id", async (req, res) => {
  res.json(await getPayment(paymentId.parse(req.params.id)));
});

customerRouter.post("/payments/:id/approve", async (req, res) => {
  const id = paymentId.parse(req.params.id);
  const result = await approvePayment(id, res.locals.customerId);
  wakeScheduler();
  res.json(result);
});

customerRouter.post("/payments/:id/decline", async (req, res) => {
  const id = paymentId.parse(req.params.id);
  const result = await declinePayment(id, res.locals.customerId);
  wakeScheduler();
  res.json(result);
});
