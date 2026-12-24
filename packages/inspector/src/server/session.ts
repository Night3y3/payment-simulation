import { randomUUID } from "node:crypto";

export const SESSION_COOKIE = "paysim-inspector-session";

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;

export const isEnabled = () => process.env.INSPECTOR !== "off";

/** Nothing is recorded until a browser opens the inspector and gets a session */
export const readSession = (cookie: unknown) =>
  isEnabled() && typeof cookie === "string" && UUID.test(cookie)
    ? cookie
    : undefined;

export const createSession = () => randomUUID();

export const cookieOptions = (appUrl: string | undefined) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: appUrl?.startsWith("https:") ?? false,
});
