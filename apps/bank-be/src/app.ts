import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./errors";
import { authRouter } from "./routes/auth";
import { customerRouter } from "./routes/customer";
import { gatewayRouter } from "./routes/gateway";
import { mailboxRouter } from "./routes/mailbox";

export const app = express();

app.use(helmet(), express.json({ limit: "16kb" }), cookieParser());

app.get("/health", (_req, res) => {
  res.sendStatus(200);
});
app.use("/api/auth", authRouter);
app.use("/api/gateway", gatewayRouter);
app.use("/api/mailbox", mailboxRouter);
app.use("/api", customerRouter);
app.use(errorHandler);
