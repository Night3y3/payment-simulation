import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { endSession, openInbox, startSession } from "../auth";
import {
  authenticateCustomer,
  registerCustomer,
  verifyCustomer,
} from "../services/customers";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email"));

const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your name").max(80),
  email,
  phone: z.string().regex(/^\d{10}$/, "Enter a 10-digit phone number"),
  password: z
    .string()
    .min(8, "Use at least 8 characters for your password")
    .max(72),
});
const loginSchema = z.object({ email, password: z.string().max(72) });
const verifySchema = z.object({ token: z.string() });

export const authRouter = Router();

authRouter.use(
  rateLimit({
    windowMs: 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { message: "Too many attempts. Wait a minute and try again." },
  }),
);

authRouter.post("/signup", async (req, res) => {
  openInbox(res, await registerCustomer(signupSchema.parse(req.body)));
  res.sendStatus(201);
});

authRouter.post("/verify", async (req, res) => {
  await verifyCustomer(verifySchema.parse(req.body).token);
  res.sendStatus(204);
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  startSession(res, await authenticateCustomer(email, password));
  res.sendStatus(204);
});

authRouter.post("/logout", (_req, res) => {
  endSession(res);
  res.sendStatus(204);
});
