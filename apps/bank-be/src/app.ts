import {
  createInspectorRouter,
  recordRequests,
} from "@repo/inspector/server/express";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { config } from "./config";
import { errorHandler } from "./errors";
import { authRouter } from "./routes/auth";
import { customerRouter } from "./routes/customer";
import { gatewayRouter } from "./routes/gateway";
import { mailboxRouter } from "./routes/mailbox";

const RECORDED_ROUTES = {
  "POST /auth/signup": { kind: "action", name: "Open account" },
  "POST /auth/verify": { kind: "action", name: "Verify email" },
  "POST /auth/login": { kind: "action", name: "Sign in" },
  "POST /payments/:id/approve": { kind: "action", name: "Approve" },
  "POST /payments/:id/decline": { kind: "action", name: "Decline" },
  "GET /account": { kind: "page", name: "Account" },
  "GET /mailbox": { kind: "page", name: "Simulated inbox" },
  "GET /payments/:id": { kind: "page", name: "Approve a payment" },
} as const;

export const app = express();

app.use(helmet(), express.json({ limit: "16kb" }), cookieParser());

app.get("/health", (_req, res) => {
  res.sendStatus(200);
});
app.use("/api/inspector", createInspectorRouter(config.appUrl));
app.use("/api", recordRequests("bank", RECORDED_ROUTES));
app.use("/api/auth", authRouter);
app.use("/api/gateway", gatewayRouter);
app.use("/api/mailbox", mailboxRouter);
app.use("/api", customerRouter);
app.use(errorHandler);
