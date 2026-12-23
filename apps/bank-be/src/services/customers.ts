import { randomInt } from "node:crypto";
import { db, Prisma } from "@repo/db/client";
import bcrypt from "bcrypt";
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

export const registerCustomer = async ({
  password,
  ...details
}: NewCustomer) => {
  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
  try {
    return await db.$transaction(async (tx) => {
      const { id, email } = await tx.bankCustomer.create({
        data: { ...details, passwordHash },
      });
      const token = issueToken(id, "verify-email", VERIFICATION_SECONDS);
      await tx.mailboxMessage.create({
        data: {
          recipient: email,
          subject: "Verify your email to open your account",
          link: `${config.appUrl}/verify?token=${token}`,
        },
      });
      return id;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new HttpError(409, "This email or phone number is already in use");
    }
    throw error;
  }
};

export const verifyCustomer = async (token: string) => {
  const id = readToken(token, "verify-email");
  if (!id) throw new HttpError(400, "This link is invalid or has expired");

  await db.$transaction(async (tx) => {
    const { count } = await tx.bankCustomer.updateMany({
      where: { id, verifiedAt: null },
      data: { verifiedAt: new Date() },
    });
    if (!count) return;
    await tx.bankAccount.create({
      data: {
        customerId: id,
        accountNumber: `5${randomInt(1e11).toString().padStart(11, "0")}`,
        balance: OPENING_BALANCE,
        entries: {
          create: {
            amount: OPENING_BALANCE,
            balanceAfter: OPENING_BALANCE,
            description: "Opening deposit",
          },
        },
      },
    });
  });
};

export const authenticateCustomer = async (email: string, password: string) => {
  const customer = await db.bankCustomer.findUnique({ where: { email } });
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
};
