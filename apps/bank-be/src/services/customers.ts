import { randomInt } from "node:crypto";
import { db, requireRow } from "@repo/db/client";
import { isUniqueViolation } from "@repo/db/errors";
import {
  bankAccounts,
  bankCustomers,
  bankEntries,
  mailboxMessages,
} from "@repo/db/schema";
import { traced } from "@repo/trace";
import bcrypt from "bcrypt";
import { and, eq, isNull } from "drizzle-orm";
import { issueToken, readToken } from "../auth";
import { config } from "../config";
import { HttpError } from "../errors";

const HASH_ROUNDS = 10;
const OPENING_BALANCE = 50_000_00;
const VERIFICATION_SECONDS = 24 * 60 * 60;

// Compared against when the email is unknown, so response time reveals nothing
const placeholderHash = bcrypt.hashSync("placeholder", HASH_ROUNDS);

type NewCustomer = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
};

export const registerCustomer = traced(
  "registerCustomer",
  "Saves a customer and writes the verification email",
  async ({ password, ...details }: NewCustomer) => {
    const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
    try {
      return await db.transaction(async (tx) => {
        const { id } = requireRow(
          await tx
            .insert(bankCustomers)
            .values({ ...details, passwordHash })
            .returning({ id: bankCustomers.id }),
        );
        const token = issueToken(id, "verify-email", VERIFICATION_SECONDS);
        await tx.insert(mailboxMessages).values({
          recipient: details.email,
          subject: "Verify your email to open your account",
          link: `${config.appUrl}/verify?token=${token}`,
        });
        return id;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new HttpError(
          409,
          "This email or phone number is already in use",
        );
      }
      throw error;
    }
  },
);

export const verifyCustomer = traced(
  "verifyCustomer",
  "Marks the email verified and opens the account",
  async (token: string) => {
    const id = readToken(token, "verify-email");
    if (!id) throw new HttpError(400, "This link is invalid or has expired");

    await db.transaction(async (tx) => {
      const { rowCount } = await tx
        .update(bankCustomers)
        .set({ verifiedAt: new Date() })
        .where(and(eq(bankCustomers.id, id), isNull(bankCustomers.verifiedAt)));
      if (!rowCount) return;
      const account = requireRow(
        await tx
          .insert(bankAccounts)
          .values({
            customerId: id,
            accountNumber: `5${randomInt(1e11).toString().padStart(11, "0")}`,
            balance: OPENING_BALANCE,
          })
          .returning({ id: bankAccounts.id }),
      );
      await tx.insert(bankEntries).values({
        accountId: account.id,
        amount: OPENING_BALANCE,
        balanceAfter: OPENING_BALANCE,
        description: "Opening deposit",
      });
    });
  },
);

export const authenticateCustomer = traced(
  "authenticateCustomer",
  "Checks the email and password",
  async (email: string, password: string) => {
    const [customer] = await db
      .select()
      .from(bankCustomers)
      .where(eq(bankCustomers.email, email));
    const matches = await bcrypt.compare(
      password,
      customer?.passwordHash ?? placeholderHash,
    );
    if (!customer || !matches) {
      throw new HttpError(401, "Email or password is incorrect");
    }
    if (!customer.verifiedAt) {
      throw new HttpError(403, "Verify your email before signing in");
    }
    return customer.id;
  },
);
