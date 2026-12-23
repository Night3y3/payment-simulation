-- CreateEnum
CREATE TYPE "PaymentRequestStatus" AS ENUM ('Open', 'Paid', 'Cancelled');

-- AlterEnum
ALTER TYPE "LedgerEntryType" ADD VALUE 'MerchantPayment';

-- Merchants now sign in with a password. Existing rows get an empty hash, which never matches
ALTER TABLE "Merchant" ADD COLUMN "password" TEXT NOT NULL DEFAULT '',
ADD COLUMN "balance" INTEGER NOT NULL DEFAULT 0,
DROP COLUMN "auth_type";
ALTER TABLE "Merchant" ALTER COLUMN "password" DROP DEFAULT;

-- DropEnum
DROP TYPE "AuthType";

-- CreateTable
CREATE TABLE "PaymentRequest" (
    "id" UUID NOT NULL,
    "merchantId" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "status" "PaymentRequestStatus" NOT NULL DEFAULT 'Open',
    "payerId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentRequest_merchantId_createdAt_idx" ON "PaymentRequest"("merchantId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
