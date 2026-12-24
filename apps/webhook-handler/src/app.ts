import { withoutValues } from "@repo/db/errors";
import { bankEventSchema, type BankEvent } from "@repo/shared/bank-contract";
import {
  SIGNATURE_HEADER,
  verifyWebhook,
} from "@repo/shared/webhook-signature";
import { recordServiceRequests } from "@repo/inspector/server/express";
import {
  failDeposit,
  failWithdrawal,
  settleDeposit,
  settleWithdrawal,
  type SettlementResult,
} from "@repo/wallet";
import express, {
  type ErrorRequestHandler,
  type RequestHandler,
} from "express";
import { config } from "./config";

const STATUS_CODES: Record<SettlementResult, number> = {
  applied: 200,
  duplicate: 200,
  mismatch: 409,
  unknown: 404,
};

const settle = ({ type, data }: BankEvent) => {
  switch (type) {
    case "payment.captured":
      return settleDeposit(data.reference, data.amount);
    case "payment.failed":
      return failDeposit(data.reference, data.reason);
    case "payout.settled":
      return settleWithdrawal(data.reference);
    case "payout.failed":
      return failWithdrawal(data.reference, data.reason);
  }
};

const parseEvent = (body: string) => {
  try {
    return bankEventSchema.parse(JSON.parse(body));
  } catch {
    return null;
  }
};

const requireSignature: RequestHandler = (req, res, next) => {
  const body = typeof req.body === "string" ? req.body : "";
  if (verifyWebhook(config.webhookSecret, body, req.get(SIGNATURE_HEADER))) {
    next();
  } else {
    res.status(401).json({ message: "Invalid signature" });
  }
};

const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  console.error(withoutValues(error));
  if (res.headersSent) return next(error);
  res.status(500).json({ message: "Could not process the event" });
};

export const app = express();

app.get("/health", (_req, res) => {
  res.sendStatus(200);
});

app.post(
  config.path,
  express.text({ type: "application/json", limit: "16kb" }),
  requireSignature,
  recordServiceRequests("webhook"),
  async (req, res) => {
    const event = parseEvent(req.body);
    if (!event) {
      res.status(400).json({ message: "Unrecognised event" });
      return;
    }
    const result = await settle(event);
    res.status(STATUS_CODES[result]).json({ result });
  },
);

app.use(errorHandler);
