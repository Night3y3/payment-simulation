-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "bank";

-- CreateEnum
CREATE TYPE "bank"."BankPaymentStatus" AS ENUM ('Pending', 'Approved', 'Declined', 'Expired');
CREATE TYPE "bank"."BankPayoutStatus" AS ENUM ('Settled', 'Rejected');
CREATE TYPE "bank"."WebhookDeliveryStatus" AS ENUM ('Pending', 'Delivered', 'Dead');

-- CreateTable
CREATE TABLE "bank"."BankCustomer" (
    "id" SERIAL NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankCustomer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bank"."BankAccount" (
    "id" SERIAL NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "balance" INTEGER NOT NULL,
    "customerId" INTEGER NOT NULL,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BankAccount_non_negative" CHECK ("balance" >= 0)
);

CREATE TABLE "bank"."BankEntry" (
    "id" SERIAL NOT NULL,
    "accountId" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bank"."BankPayment" (
    "id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "returnUrl" TEXT NOT NULL,
    "status" "bank"."BankPaymentStatus" NOT NULL DEFAULT 'Pending',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "customerId" INTEGER,

    CONSTRAINT "BankPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bank"."BankPayout" (
    "id" SERIAL NOT NULL,
    "reference" UUID NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "bank"."BankPayoutStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankPayout_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bank"."WebhookDelivery" (
    "id" UUID NOT NULL,
    "reference" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "bank"."WebhookDeliveryStatus" NOT NULL DEFAULT 'Pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookDelivery_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bank"."MailboxMessage" (
    "id" SERIAL NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MailboxMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BankCustomer_email_key" ON "bank"."BankCustomer"("email");
CREATE UNIQUE INDEX "BankCustomer_phone_key" ON "bank"."BankCustomer"("phone");
CREATE UNIQUE INDEX "BankAccount_accountNumber_key" ON "bank"."BankAccount"("accountNumber");
CREATE UNIQUE INDEX "BankAccount_customerId_key" ON "bank"."BankAccount"("customerId");
CREATE INDEX "BankEntry_accountId_id_idx" ON "bank"."BankEntry"("accountId", "id" DESC);
CREATE INDEX "BankPayment_status_expiresAt_idx" ON "bank"."BankPayment"("status", "expiresAt");
CREATE UNIQUE INDEX "BankPayout_reference_key" ON "bank"."BankPayout"("reference");
CREATE INDEX "WebhookDelivery_status_nextAttemptAt_idx" ON "bank"."WebhookDelivery"("status", "nextAttemptAt");
CREATE INDEX "WebhookDelivery_reference_idx" ON "bank"."WebhookDelivery"("reference");

-- AddForeignKey
ALTER TABLE "bank"."BankAccount" ADD CONSTRAINT "BankAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "bank"."BankCustomer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bank"."BankEntry" ADD CONSTRAINT "BankEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "bank"."BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bank"."BankPayment" ADD CONSTRAINT "BankPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "bank"."BankCustomer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
