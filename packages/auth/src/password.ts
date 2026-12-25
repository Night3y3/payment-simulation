import { traced } from "@repo/trace";
import bcrypt from "bcrypt";
import { z } from "zod";

const HASH_ROUNDS = 10;

// Compared against when the user is unknown, so response time reveals nothing
const placeholderHash = bcrypt.hashSync("placeholder", HASH_ROUNDS);

export const newPasswordSchema = z
  .string()
  .min(8, "Use at least 8 characters for your password")
  .max(72, "Use at most 72 characters for your password");

export const hashPassword = traced(
  "hashPassword",
  "Turns the password into a hash that cannot be reversed",
  (password: string) => bcrypt.hash(password, HASH_ROUNDS),
);

export const verifyPassword = traced(
  "verifyPassword",
  "Compares the password with the stored hash",
  (password: string, hash?: string) =>
    bcrypt.compare(password, hash || placeholderHash),
);
