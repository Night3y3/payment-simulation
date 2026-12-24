import { randomInt, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { text } from "node:stream/consumers";
import { db, requireRow } from "@repo/db/client";
import {
  bankPayments,
  mailboxMessages,
  webhookDeliveries,
} from "@repo/db/schema";
import {
  SIGNATURE_HEADER,
  verifyWebhook,
} from "@repo/shared/webhook-signature";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { config } from "../src/config";
import { backoffMs, deliverDueEvents } from "../src/services/outbox";
import { expirePayments } from "../src/services/payments";

const OPENING_BALANCE = 50_000_00;
const password = "correct horse";
const returnUrl = "http://localhost:3001/transfer";

const received: { body: string; signature: string | undefined }[] = [];
let responseStatus = 200;
let receiver: Server;

beforeAll(async () => {
  receiver = createServer(async (req, res) => {
    received.push({
      body: await text(req),
      signature: req.headers[SIGNATURE_HEADER]?.toString(),
    });
    res.writeHead(responseStatus).end();
  });
  await new Promise<void>((resolve) => {
    receiver.listen(Number(new URL(config.webhookUrl).port), resolve);
  });
});

beforeEach(async () => {
  await db.delete(webhookDeliveries);
  await db.delete(bankPayments);
  received.length = 0;
  responseStatus = 200;
});

afterAll(async () => {
  receiver.close();
  await db.$client.end();
});

const signUp = async () => {
  const email = `${randomUUID()}@paysim.test`;
  await request(app)
    .post("/api/auth/signup")
    .send({
      fullName: "Test Customer",
      email,
      phone: `8${randomInt(1e9).toString().padStart(9, "0")}`,
      password,
    })
    .expect(201);
  const { link } = requireRow(
    await db
      .select()
      .from(mailboxMessages)
      .where(eq(mailboxMessages.recipient, email)),
  );
  return { email, token: new URL(link).searchParams.get("token") };
};

const signIn = async () => {
  const { email, token } = await signUp();
  await request(app).post("/api/auth/verify").send({ token }).expect(204);
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send({ email, password }).expect(204);
  return agent;
};

const gateway = (path: string, body: object) =>
  request(app)
    .post(`/api/gateway/${path}`)
    .auth(config.apiKey, { type: "bearer" })
    .send(body);

const openPayment = async (amount = 1000) => {
  const { body } = await gateway("payments", { amount, returnUrl }).expect(201);
  return body.id as string;
};

const deliveries = () => db.select().from(webhookDeliveries);

const events = async () => (await deliveries()).map(({ payload }) => payload);

describe("accounts", () => {
  it("requires verification before sign in", async () => {
    const { email, token } = await signUp();
    const login = () =>
      request(app).post("/api/auth/login").send({ email, password });

    await login().expect(403);
    await request(app).post("/api/auth/verify").send({ token }).expect(204);
    await request(app).post("/api/auth/verify").send({ token }).expect(204);
    await login().expect(204);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const { email } = await signUp();
    const attempt = (address: string) =>
      request(app)
        .post("/api/auth/login")
        .send({ email: address, password: "wrong password" })
        .expect(401);
    const [known, unknown] = await Promise.all([
      attempt(email),
      attempt("nobody@paysim.test"),
    ]);
    expect(known.body).toEqual(unknown.body);
  });

  it("does not accept a verification token as a session", async () => {
    const { token } = await signUp();
    await request(app)
      .get("/api/account")
      .set("Cookie", `bank_session=${token}`)
      .expect(401);
  });

  it("shows verification mail only to the browser that signed up", async () => {
    const details = () => ({
      fullName: "Test Customer",
      email: `${randomUUID()}@paysim.test`,
      phone: `8${randomInt(1e9).toString().padStart(9, "0")}`,
      password,
    });
    const [first, second] = [request.agent(app), request.agent(app)];
    const mine = details();
    await first.post("/api/auth/signup").send(mine).expect(201);
    await second.post("/api/auth/signup").send(details()).expect(201);

    const inbox = await first.get("/api/mailbox").expect(200);
    expect(inbox.body).toMatchObject([{ recipient: mine.email }]);
    expect(inbox.body).toHaveLength(1);
    await request(app).get("/api/mailbox").expect(200, []);
  });

  it("does not accept an inbox cookie as a session", async () => {
    const agent = request.agent(app);
    const { headers } = await agent.post("/api/auth/signup").send({
      fullName: "Test Customer",
      email: `${randomUUID()}@paysim.test`,
      phone: `8${randomInt(1e9).toString().padStart(9, "0")}`,
      password,
    });
    const [cookie = ""] = headers["set-cookie"] ?? [];
    const token = cookie.split(";")[0]?.replace("bank_inbox=", "");
    await request(app)
      .get("/api/account")
      .set("Cookie", `bank_session=${token}`)
      .expect(401);
  });

  it("opens with a statement and never exposes the password hash", async () => {
    const agent = await signIn();
    const { body, text } = await agent.get("/api/account").expect(200);
    expect(body.balance).toBe(OPENING_BALANCE);
    expect(body.entries).toHaveLength(1);
    expect(text).not.toContain("$2b$");
  });
});

describe("payments", () => {
  it("rejects partners without the API key", async () => {
    await request(app)
      .post("/api/gateway/payments")
      .send({ amount: 1000, returnUrl })
      .expect(401);
  });

  it("debits once when approved twice at the same time", async () => {
    const agent = await signIn();
    const id = await openPayment();
    const responses = await Promise.all([
      agent.post(`/api/payments/${id}/approve`),
      agent.post(`/api/payments/${id}/approve`),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    const { body } = await agent.get("/api/account");
    expect(body.balance).toBe(OPENING_BALANCE - 1000);
    expect(await events()).toEqual([
      { type: "payment.captured", data: { reference: id, amount: 1000 } },
    ]);
  });

  it("stays open when the balance is too low", async () => {
    const agent = await signIn();
    const id = await openPayment(OPENING_BALANCE + 1);
    await agent.post(`/api/payments/${id}/approve`).expect(422);
    const { body } = await agent.get(`/api/payments/${id}`);
    expect(body.status).toBe("Pending");
    expect(await events()).toEqual([]);
  });

  it("cannot be approved after it is declined", async () => {
    const agent = await signIn();
    const id = await openPayment();
    await agent.post(`/api/payments/${id}/decline`).expect(200);
    await agent.post(`/api/payments/${id}/approve`).expect(409);
  });

  it("expires when nobody approves it", async () => {
    const agent = await signIn();
    const id = await openPayment();
    await db
      .update(bankPayments)
      .set({ expiresAt: new Date(0) })
      .where(eq(bankPayments.id, id));
    await agent.post(`/api/payments/${id}/approve`).expect(409);
    await expirePayments();
    expect(await events()).toMatchObject([
      { type: "payment.failed", data: { reference: id } },
    ]);
  });
});

describe("payouts", () => {
  it("credits an account once per reference", async () => {
    const agent = await signIn();
    const { accountNumber } = (await agent.get("/api/account")).body;
    const payout = { reference: randomUUID(), accountNumber, amount: 700 };

    await gateway("payouts", payout).expect(202);
    await gateway("payouts", payout).expect(202);
    await gateway("payouts", { ...payout, amount: 800 }).expect(409);

    const { body } = await agent.get("/api/account");
    expect(body.balance).toBe(OPENING_BALANCE + 700);
    expect(await events()).toHaveLength(1);
  });

  it("reports an unknown account as failed", async () => {
    await gateway("payouts", {
      reference: randomUUID(),
      accountNumber: "000000000000",
      amount: 700,
    }).expect(202);
    expect(await events()).toMatchObject([
      { type: "payout.failed", data: { reason: "Bank account not found" } },
    ]);
  });
});

describe("outbox", () => {
  const enqueue = () =>
    gateway("payouts", {
      reference: randomUUID(),
      accountNumber: "000000000000",
      amount: 700,
    }).expect(202);

  it("delivers a signed event exactly once across parallel workers", async () => {
    await enqueue();
    await Promise.all([deliverDueEvents(), deliverDueEvents()]);

    expect(received).toHaveLength(1);
    const [{ body, signature }] = received as [(typeof received)[number]];
    expect(verifyWebhook(config.webhookSecret, body, signature)).toBe(true);
    const [delivery] = await deliveries();
    expect(delivery?.status).toBe("Delivered");
  });

  it("retries later when the wallet is unavailable", async () => {
    responseStatus = 503;
    await enqueue();
    await deliverDueEvents();

    const [delivery] = await deliveries();
    expect(delivery).toMatchObject({
      status: "Pending",
      attempts: 1,
      lastError: "Received HTTP 503",
    });
    expect(delivery?.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("gives up after the last attempt and revives on resubmission", async () => {
    responseStatus = 503;
    await enqueue();
    await db.update(webhookDeliveries).set({ attempts: 9 });
    await deliverDueEvents();
    const [dead] = await deliveries();
    expect(dead?.status).toBe("Dead");

    await gateway("payouts", {
      reference: dead?.reference,
      accountNumber: "000000000000",
      amount: 700,
    }).expect(202);
    const [revived] = await deliveries();
    expect(revived?.status).toBe("Pending");
  });

  it("resends a payment event the wallet never received", async () => {
    const agent = await signIn();
    const id = await openPayment();
    await agent.post(`/api/payments/${id}/approve`).expect(200);
    await db.update(webhookDeliveries).set({ status: "Dead" });

    await gateway(`payments/${id}/resend-events`, {}).expect(202);
    await deliverDueEvents();
    expect(received).toHaveLength(1);

    await gateway(`payments/${id}/resend-events`, {}).expect(202);
    await deliverDueEvents();
    expect(received).toHaveLength(1);
  });

  it("does not resend events for an unknown payment", async () => {
    await gateway(`payments/${randomUUID()}/resend-events`, {}).expect(404);
    await gateway("payments/not-an-id/resend-events", {}).expect(400);
  });

  it("backs off exponentially up to a limit", () => {
    expect([1, 2, 3, 30].map(backoffMs)).toEqual([1000, 2000, 4000, 900_000]);
  });
});
