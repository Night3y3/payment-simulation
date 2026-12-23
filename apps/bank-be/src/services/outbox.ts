import type { Prisma } from "@repo/db/client";
import { db } from "@repo/db/client";
import type { BankEvent } from "@repo/shared/bank-contract";
import { SIGNATURE_HEADER, signWebhook } from "@repo/shared/webhook-signature";
import { config } from "../config";

const BATCH_SIZE = 20;
const MAX_ATTEMPTS = 10;
const REQUEST_TIMEOUT_MS = 10_000;
const LEASE_SECONDS = 30;
const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 15 * 60_000;

type ClaimedDelivery = {
  id: string;
  payload: Prisma.JsonValue;
  attempts: number;
};

const fromNow = (ms: number) => new Date(Date.now() + ms);

export const backoffMs = (attempts: number) =>
  Math.min(BASE_BACKOFF_MS * 2 ** (attempts - 1), MAX_BACKOFF_MS);

export const enqueueEvent = (
  tx: Prisma.TransactionClient,
  event: BankEvent,
  delayMs = 0,
) =>
  tx.webhookDelivery.create({
    data: {
      reference: event.data.reference,
      payload: event,
      nextAttemptAt: fromNow(delayMs),
    },
  });

export const reviveDeliveries = (reference: string) =>
  db.webhookDelivery.updateMany({
    where: { reference, status: "Dead" },
    data: { status: "Pending", attempts: 0, nextAttemptAt: new Date() },
  });

const send = async (payload: Prisma.JsonValue) => {
  const body = JSON.stringify(payload);
  const response = await fetch(config.webhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [SIGNATURE_HEADER]: signWebhook(config.webhookSecret, body),
    },
    body,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Received HTTP ${response.status}`);
};

const deliver = async ({ id, payload, attempts }: ClaimedDelivery) => {
  try {
    await send(payload);
    await db.webhookDelivery.update({
      where: { id },
      data: { status: "Delivered", lastError: null },
    });
  } catch (error) {
    await db.webhookDelivery.update({
      where: { id },
      data: {
        status: attempts >= MAX_ATTEMPTS ? "Dead" : "Pending",
        nextAttemptAt: fromNow(backoffMs(attempts)),
        lastError: error instanceof Error ? error.message : String(error),
      },
    });
  }
};

const claimDueDeliveries = () => db.$queryRaw<ClaimedDelivery[]>`
  UPDATE bank."WebhookDelivery"
  SET attempts = attempts + 1,
      "nextAttemptAt" = timezone('utc', now()) + ${LEASE_SECONDS} * interval '1 second'
  WHERE id IN (
    SELECT id FROM bank."WebhookDelivery"
    WHERE status = 'Pending' AND "nextAttemptAt" <= timezone('utc', now())
    ORDER BY "nextAttemptAt"
    LIMIT ${BATCH_SIZE}
    FOR UPDATE SKIP LOCKED
  )
  RETURNING id, payload, attempts
`;

export const deliverDueEvents = async () => {
  const deliveries = await claimDueDeliveries();
  await Promise.all(deliveries.map(deliver));
};

export const nextDeliveryAt = async () => {
  const next = await db.webhookDelivery.findFirst({
    where: { status: "Pending" },
    orderBy: { nextAttemptAt: "asc" },
    select: { nextAttemptAt: true },
  });
  return next?.nextAttemptAt;
};
