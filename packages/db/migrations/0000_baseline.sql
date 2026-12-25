CREATE SCHEMA "bank";
--> statement-breakpoint
CREATE TYPE "bank"."BankPaymentStatus" AS ENUM('Pending', 'Approved', 'Declined', 'Expired');--> statement-breakpoint
CREATE TYPE "bank"."BankPayoutStatus" AS ENUM('Settled', 'Rejected');--> statement-breakpoint
CREATE TYPE "public"."LedgerEntryType" AS ENUM('OpeningBalance', 'Deposit', 'Withdrawal', 'TransferIn', 'TransferOut', 'MerchantPayment');--> statement-breakpoint
CREATE TYPE "public"."PaymentRequestStatus" AS ENUM('Open', 'Paid', 'Cancelled');--> statement-breakpoint
CREATE TYPE "public"."OnRampStatus" AS ENUM('Success', 'Failure', 'Processing');--> statement-breakpoint
CREATE TYPE "bank"."WebhookDeliveryStatus" AS ENUM('Pending', 'Delivered', 'Dead');--> statement-breakpoint
CREATE TABLE "Balance" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"amount" integer NOT NULL,
	"locked" integer NOT NULL,
	CONSTRAINT "Balance_non_negative" CHECK ("Balance"."amount" >= 0 AND "Balance"."locked" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bank"."BankAccount" (
	"id" serial PRIMARY KEY NOT NULL,
	"accountNumber" text NOT NULL,
	"balance" integer NOT NULL,
	"customerId" integer NOT NULL,
	CONSTRAINT "BankAccount_non_negative" CHECK ("bank"."BankAccount"."balance" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bank"."BankCustomer" (
	"id" serial PRIMARY KEY NOT NULL,
	"fullName" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"passwordHash" text NOT NULL,
	"verifiedAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank"."BankEntry" (
	"id" serial PRIMARY KEY NOT NULL,
	"accountId" integer NOT NULL,
	"amount" integer NOT NULL,
	"balanceAfter" integer NOT NULL,
	"description" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank"."BankPayment" (
	"id" uuid PRIMARY KEY NOT NULL,
	"amount" integer NOT NULL,
	"returnUrl" text NOT NULL,
	"status" "bank"."BankPaymentStatus" DEFAULT 'Pending' NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"customerId" integer
);
--> statement-breakpoint
CREATE TABLE "bank"."BankPayout" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference" uuid NOT NULL,
	"accountNumber" text NOT NULL,
	"amount" integer NOT NULL,
	"status" "bank"."BankPayoutStatus" NOT NULL,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "LedgerEntry" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"type" "LedgerEntryType" NOT NULL,
	"amount" integer NOT NULL,
	"balanceAfter" integer NOT NULL,
	"description" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank"."MailboxMessage" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipient" text NOT NULL,
	"subject" text NOT NULL,
	"link" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Merchant" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"password" text NOT NULL,
	"balance" integer DEFAULT 0 NOT NULL,
	"locked" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "Merchant_non_negative" CHECK ("Merchant"."balance" >= 0 AND "Merchant"."locked" >= 0)
);
--> statement-breakpoint
CREATE TABLE "OffRampTransaction" (
	"id" serial PRIMARY KEY NOT NULL,
	"status" "OnRampStatus" DEFAULT 'Processing' NOT NULL,
	"reference" text NOT NULL,
	"accountNumber" text NOT NULL,
	"amount" integer NOT NULL,
	"startTime" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"failureReason" text,
	"userId" integer,
	"merchantId" integer,
	CONSTRAINT "OffRampTransaction_one_owner" CHECK (num_nonnulls("OffRampTransaction"."userId", "OffRampTransaction"."merchantId") = 1)
);
--> statement-breakpoint
CREATE TABLE "OnRampTransaction" (
	"id" serial PRIMARY KEY NOT NULL,
	"status" "OnRampStatus" NOT NULL,
	"token" text NOT NULL,
	"provider" text NOT NULL,
	"amount" integer NOT NULL,
	"startTime" timestamp (3) NOT NULL,
	"userId" integer NOT NULL,
	"failureReason" text
);
--> statement-breakpoint
CREATE TABLE "p2pTransfer" (
	"id" serial PRIMARY KEY NOT NULL,
	"amount" integer NOT NULL,
	"timestamp" timestamp (3) NOT NULL,
	"fromUserId" integer NOT NULL,
	"toUserId" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "PaymentRequest" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchantId" integer NOT NULL,
	"amount" integer NOT NULL,
	"description" text NOT NULL,
	"status" "PaymentRequestStatus" DEFAULT 'Open' NOT NULL,
	"payerId" integer,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "User" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text,
	"name" text,
	"number" text NOT NULL,
	"password" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank"."WebhookDelivery" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reference" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "bank"."WebhookDeliveryStatus" DEFAULT 'Pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"nextAttemptAt" timestamp (3) NOT NULL,
	"lastError" text,
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Balance" ADD CONSTRAINT "Balance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "bank"."BankAccount" ADD CONSTRAINT "BankAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "bank"."BankCustomer"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "bank"."BankEntry" ADD CONSTRAINT "BankEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "bank"."BankAccount"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "bank"."BankPayment" ADD CONSTRAINT "BankPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "bank"."BankCustomer"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OffRampTransaction" ADD CONSTRAINT "OffRampTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OffRampTransaction" ADD CONSTRAINT "OffRampTransaction_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "public"."Merchant"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OnRampTransaction" ADD CONSTRAINT "OnRampTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "p2pTransfer" ADD CONSTRAINT "p2pTransfer_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "public"."User"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "p2pTransfer" ADD CONSTRAINT "p2pTransfer_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "public"."User"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "public"."Merchant"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "Balance_userId_key" ON "Balance" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "BankAccount_accountNumber_key" ON "bank"."BankAccount" USING btree ("accountNumber");--> statement-breakpoint
CREATE UNIQUE INDEX "BankAccount_customerId_key" ON "bank"."BankAccount" USING btree ("customerId");--> statement-breakpoint
CREATE UNIQUE INDEX "BankCustomer_email_key" ON "bank"."BankCustomer" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "BankCustomer_phone_key" ON "bank"."BankCustomer" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "BankEntry_accountId_id_idx" ON "bank"."BankEntry" USING btree ("accountId","id" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "BankPayment_status_expiresAt_idx" ON "bank"."BankPayment" USING btree ("status","expiresAt");--> statement-breakpoint
CREATE UNIQUE INDEX "BankPayout_reference_key" ON "bank"."BankPayout" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "LedgerEntry_userId_id_idx" ON "LedgerEntry" USING btree ("userId","id" DESC NULLS FIRST);--> statement-breakpoint
CREATE UNIQUE INDEX "Merchant_email_key" ON "Merchant" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "OffRampTransaction_reference_key" ON "OffRampTransaction" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "OffRampTransaction_userId_startTime_idx" ON "OffRampTransaction" USING btree ("userId","startTime" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "OffRampTransaction_merchantId_startTime_idx" ON "OffRampTransaction" USING btree ("merchantId","startTime" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "OffRampTransaction_status_startTime_idx" ON "OffRampTransaction" USING btree ("status","startTime");--> statement-breakpoint
CREATE UNIQUE INDEX "OnRampTransaction_token_key" ON "OnRampTransaction" USING btree ("token");--> statement-breakpoint
CREATE INDEX "OnRampTransaction_userId_startTime_idx" ON "OnRampTransaction" USING btree ("userId","startTime" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "OnRampTransaction_status_startTime_idx" ON "OnRampTransaction" USING btree ("status","startTime");--> statement-breakpoint
CREATE INDEX "PaymentRequest_merchantId_createdAt_idx" ON "PaymentRequest" USING btree ("merchantId","createdAt" DESC NULLS FIRST);--> statement-breakpoint
CREATE UNIQUE INDEX "User_email_key" ON "User" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "User_number_key" ON "User" USING btree ("number");--> statement-breakpoint
CREATE INDEX "WebhookDelivery_status_nextAttemptAt_idx" ON "bank"."WebhookDelivery" USING btree ("status","nextAttemptAt");--> statement-breakpoint
CREATE INDEX "WebhookDelivery_reference_idx" ON "bank"."WebhookDelivery" USING btree ("reference");