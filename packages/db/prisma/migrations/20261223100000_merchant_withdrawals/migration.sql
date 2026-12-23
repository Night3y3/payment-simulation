-- AlterTable
ALTER TABLE "Merchant" ADD COLUMN "locked" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Merchant" ADD CONSTRAINT "Merchant_non_negative" CHECK ("balance" >= 0 AND "locked" >= 0);

-- Withdrawals now belong to either a wallet user or a merchant
ALTER TABLE "OffRampTransaction" ALTER COLUMN "userId" DROP NOT NULL,
ADD COLUMN "merchantId" INTEGER;
ALTER TABLE "OffRampTransaction" ADD CONSTRAINT "OffRampTransaction_one_owner" CHECK (num_nonnulls("userId", "merchantId") = 1);

-- CreateIndex
CREATE INDEX "OffRampTransaction_merchantId_startTime_idx" ON "OffRampTransaction"("merchantId", "startTime" DESC);

-- AddForeignKey
ALTER TABLE "OffRampTransaction" ADD CONSTRAINT "OffRampTransaction_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
