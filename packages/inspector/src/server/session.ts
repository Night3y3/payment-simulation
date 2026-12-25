import { randomUUID } from "node:crypto";

export const SESSION_COOKIE = "paysim-inspector-session";

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;

export const isEnabled = () => process.env.INSPECTOR !== "off";

const isUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

/** Nothing is recorded until a browser opens the inspector and gets a session */
export const readSession = (cookie: unknown) =>
  isEnabled() && isUuid(cookie) ? cookie : undefined;

/** Only trust this header after the request itself is authenticated */
export const readTraceHeader = (header: string | undefined) => {
  const [session, parent] = header?.split("/") ?? [];
  return {
    session: readSession(session),
    parent: isUuid(parent) ? parent : null,
  };
};

export const createSession = () => randomUUID();

export const cookieOptions = (appUrl: string | undefined) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: appUrl?.startsWith("https:") ?? false,
});
