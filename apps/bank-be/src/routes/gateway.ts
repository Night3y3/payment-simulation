import {
  createPaymentSchema,
  createPayoutSchema,
} from "@repo/shared/bank-contract";
import { Router } from "express";
import { requirePartner } from "../auth";
import { wakeScheduler } from "../scheduler";
import { createPayment } from "../services/payments";
import { createPayout } from "../services/payouts";

export const gatewayRouter = Router();

gatewayRouter.use(requirePartner);

gatewayRouter.post("/payments", async (req, res) => {
  res
    .status(201)
    .json(await createPayment(createPaymentSchema.parse(req.body)));
  wakeScheduler();
});

gatewayRouter.post("/payouts", async (req, res) => {
  await createPayout(createPayoutSchema.parse(req.body));
  res.sendStatus(202);
  wakeScheduler();
});
