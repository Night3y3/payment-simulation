import { createHash, timingSafeEqual } from "node:crypto";
import type { CookieOptions, Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "./config";
import { HttpError } from "./errors";

type Audience = "session" | "verify-email" | "inbox";

const SESSION_COOKIE = "bank_session";
const SESSION_SECONDS = 60 * 60;
const INBOX_COOKIE = "bank_inbox";
const INBOX_SECONDS = 24 * 60 * 60;

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: config.secureCookies,
};

export const issueToken = (
  customerId: number,
  audience: Audience,
  expiresIn = SESSION_SECONDS,
) =>
  jwt.sign({}, config.jwtSecret, {
    subject: String(customerId),
    audience,
    expiresIn,
  });

export const readToken = (token: unknown, audience: Audience) => {
  if (typeof token !== "string") return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      audience,
      algorithms: ["HS256"],
    });
    return Number(payload.sub);
  } catch {
    return null;
  }
};

export const startSession = (res: Response, customerId: number) =>
  res.cookie(SESSION_COOKIE, issueToken(customerId, "session"), {
    ...cookieOptions,
    maxAge: SESSION_SECONDS * 1000,
  });

export const endSession = (res: Response) =>
  res.clearCookie(SESSION_COOKIE, cookieOptions);

export const openInbox = (res: Response, customerId: number) =>
  res.cookie(INBOX_COOKIE, issueToken(customerId, "inbox", INBOX_SECONDS), {
    ...cookieOptions,
    maxAge: INBOX_SECONDS * 1000,
  });

export const readInboxOwner = (req: Request) =>
  readToken(req.cookies[INBOX_COOKIE], "inbox");

export const requireCustomer: RequestHandler = (req, res, next) => {
  const customerId = readToken(req.cookies[SESSION_COOKIE], "session");
  if (!customerId) throw new HttpError(401, "Sign in to continue");
  res.locals.customerId = customerId;
  next();
};

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const expectedKey = sha256(`Bearer ${config.apiKey}`);

export const requirePartner: RequestHandler = (req, _res, next) => {
  if (!timingSafeEqual(sha256(req.headers.authorization ?? ""), expectedKey)) {
    throw new HttpError(401, "Invalid API key");
  }
  next();
};
