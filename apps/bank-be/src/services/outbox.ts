import { db, type Transaction } from "@repo/db/client";
import { webhookDeliveries } from "@repo/db/schema";
import type { BankEvent } from "@repo/shared/bank-contract";
import { SIGNATURE_HEADER, signWebhook } from "@repo/shared/webhook-signature";
import { recordBackground } from "@repo/inspector/server/background";
import { currentSession, traced, traceHeaders } from "@repo/trace";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import { config } from "../config";

const BATCH_SIZE = 20;
const MAX_ATTEMPTS = 10;
const REQUEST_TIMEOUT_MS = 10_000;
const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 15 * 60_000;

type ClaimedDelivery = Pick<
  typeof webhookDeliveries.$inferSelect,
  "id" | "payload" | "attempts" | "traceSession"
>;

const fromNow = (ms: number) => new Date(Date.now() + ms);

export const backoffMs = (attempts: number) =>
  Math.min(BASE_BACKOFF_MS * 2 ** (attempts - 1), MAX_BACKOFF_MS);

export const enqueueEvent = traced(
  "enqueueEvent",
  "Queues a message for the wallet in the same transaction",
  (tx: Transaction, event: BankEvent, delayMs: number = 0) =>
    tx.insert(webhookDeliveries).values({
      reference: event.data.reference,
      payload: event,
      nextAttemptAt: fromNow(delayMs),
      traceSession: currentSession(),
    }),
);

export const reviveDeliveries = traced(
  "reviveDeliveries",
  "Retries messages the bank had given up on",
  (reference: string) =>
    db
      .update(webhookDeliveries)
      .set({ status: "Pending", attempts: 0, nextAttemptAt: new Date() })
      .where(
        and(
          eq(webhookDeliveries.reference, reference),
          eq(webhookDeliveries.status, "Dead"),
        ),
      ),
);

const send = traced(
  "send",
  "Signs the message and posts it to the wallet",
  async (payload: unknown) => {
    const body = JSON.stringify(payload);
    const response = await fetch(config.webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [SIGNATURE_HEADER]: signWebhook(config.webhookSecret, body),
        ...traceHeaders(),
      },
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Received HTTP ${response.status}`);
  },
);

const deliver = async ({ id, payload, attempts }: ClaimedDelivery) => {
  try {
    await send(payload);
    await db
      .update(webhookDeliveries)
      .set({ status: "Delivered", lastError: null })
      .where(eq(webhookDeliveries.id, id));
  } catch (error) {
    await db
      .update(webhookDeliveries)
      .set({
        status: attempts >= MAX_ATTEMPTS ? "Dead" : "Pending",
        nextAttemptAt: fromNow(backoffMs(attempts)),
        lastError: error instanceof Error ? error.message : String(error),
      })
      .where(eq(webhookDeliveries.id, id));
  }
};

const claimDueDeliveries = () => {
  const due = db
    .select({ id: webhookDeliveries.id })
    .from(webhookDeliveries)
    .where(
      and(
        eq(webhookDeliveries.status, "Pending"),
        lte(webhookDeliveries.nextAttemptAt, new Date()),
      ),
    )
    .orderBy(asc(webhookDeliveries.nextAttemptAt))
    .limit(BATCH_SIZE)
    .for("update", { skipLocked: true });
  return db
    .update(webhookDeliveries)
    .set({
      attempts: sql`${webhookDeliveries.attempts} + 1`,
      // Counted from when the query runs, not from when it started waiting for a connection
      nextAttemptAt: sql`now() + interval '30 seconds'`,
    })
    .where(inArray(webhookDeliveries.id, due))
    .returning({
      id: webhookDeliveries.id,
      payload: webhookDeliveries.payload,
      attempts: webhookDeliveries.attempts,
      traceSession: webhookDeliveries.traceSession,
    });
};

export const deliverDueEvents = async () => {
  const deliveries = await claimDueDeliveries();
  await Promise.all(
    deliveries.map((delivery) =>
      recordBackground(
        {
          app: "bank",
          session: delivery.traceSession,
          name: "Tell the wallet",
        },
        () => deliver(delivery),
      ),
    ),
  );
};

export const nextDeliveryAt = async () => {
  const [next] = await db
    .select({ nextAttemptAt: webhookDeliveries.nextAttemptAt })
    .from(webhookDeliveries)
    .where(eq(webhookDeliveries.status, "Pending"))
    .orderBy(asc(webhookDeliveries.nextAttemptAt))
    .limit(1);
  return next?.nextAttemptAt;
};
