import { withoutValues } from "@repo/db/errors";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const isClientError = (error: unknown): error is { status: number } =>
  typeof error === "object" &&
  error !== null &&
  "status" in error &&
  typeof error.status === "number" &&
  error.status >= 400 &&
  error.status < 500;

const describe = (error: unknown): [status: number, message?: string] => {
  if (error instanceof HttpError) return [error.status, error.message];
  if (error instanceof ZodError) return [400, error.issues[0]?.message];
  if (isClientError(error)) return [error.status, "Invalid request"];
  console.error(withoutValues(error));
  return [500, "Something went wrong. Try again."];
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const [status, message] = describe(error);
  res.locals.errorMessage = message;
  res.status(status).json({ message });
};
