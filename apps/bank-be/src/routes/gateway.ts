import { recordServiceRequests } from "@repo/inspector/server/express";
import {
  createPaymentSchema,
  createPayoutSchema,
} from "@repo/shared/bank-contract";
import { Router } from "express";
import { requirePartner } from "../auth";
import { wakeScheduler } from "../scheduler";
import { reviveDeliveries } from "../services/outbox";
import {
  createPayment,
  getPayment,
  paymentIdSchema,
} from "../services/payments";
import { createPayout } from "../services/payouts";

export const gatewayRouter = Router();

gatewayRouter.use(requirePartner, recordServiceRequests("bank"));

gatewayRouter.post("/payments", async (req, res) => {
  res
    .status(201)
    .json(await createPayment(createPaymentSchema.parse(req.body)));
  wakeScheduler();
});

gatewayRouter.post("/payments/:id/resend-events", async (req, res) => {
  const { id } = await getPayment(paymentIdSchema.parse(req.params.id));
  await reviveDeliveries(id);
  res.sendStatus(202);
  wakeScheduler();
});

gatewayRouter.post("/payouts", async (req, res) => {
  await createPayout(createPayoutSchema.parse(req.body));
  res.sendStatus(202);
  wakeScheduler();
});
