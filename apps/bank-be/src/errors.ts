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

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message });
  } else if (error instanceof ZodError) {
    res.status(400).json({ message: error.issues[0]?.message });
  } else if (isClientError(error)) {
    res.status(error.status).json({ message: "Invalid request" });
  } else {
    console.error(withoutValues(error));
    res.status(500).json({ message: "Something went wrong. Try again." });
  }
};
