-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('OpeningBalance', 'Deposit', 'Withdrawal', 'TransferIn', 'TransferOut');

-- AlterTable
ALTER TABLE "OnRampTransaction" ADD COLUMN "failureReason" TEXT;

-- CreateTable
CREATE TABLE "OffRampTransaction" (
    "id" SERIAL NOT NULL,
    "status" "OnRampStatus" NOT NULL DEFAULT 'Processing',
    "reference" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "failureReason" TEXT,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "OffRampTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" "LedgerEntryType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OffRampTransaction_reference_key" ON "OffRampTransaction"("reference");
CREATE INDEX "OffRampTransaction_userId_startTime_idx" ON "OffRampTransaction"("userId", "startTime" DESC);
CREATE INDEX "OffRampTransaction_status_startTime_idx" ON "OffRampTransaction"("status", "startTime");
CREATE INDEX "OnRampTransaction_userId_startTime_idx" ON "OnRampTransaction"("userId", "startTime" DESC);
CREATE INDEX "LedgerEntry_userId_id_idx" ON "LedgerEntry"("userId", "id" DESC);

-- AddForeignKey
ALTER TABLE "OffRampTransaction" ADD CONSTRAINT "OffRampTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Users created through the old login form have no balance row
INSERT INTO "Balance" ("userId", "amount", "locked")
SELECT "id", 0, 0 FROM "User"
ON CONFLICT ("userId") DO NOTHING;

-- Start the ledger from the balances that already exist
INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
SELECT "userId", 'OpeningBalance', "amount" + "locked", "amount" + "locked", 'Opening balance'
FROM "Balance"
WHERE "amount" + "locked" <> 0;

-- Balances can never go negative. NOT VALID skips rows the old transfer bug may already have broken
ALTER TABLE "Balance" ADD CONSTRAINT "Balance_non_negative" CHECK ("amount" >= 0 AND "locked" >= 0) NOT VALID;
