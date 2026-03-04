-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM (
  'PENDING',
  'PROCESSING',
  'SUCCEEDED',
  'FAILED'
);

-- CreateTable
CREATE TABLE "WithdrawalRequest" (
  "id" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "profileId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
  "reference" TEXT NOT NULL,
  "bankNameSnapshot" TEXT NOT NULL,
  "bankCodeSnapshot" TEXT NOT NULL,
  "accountNumberSnapshot" TEXT NOT NULL,
  "accountNameSnapshot" TEXT NOT NULL,
  "failureReason" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "WithdrawalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WithdrawalRequest_reference_key" ON "WithdrawalRequest"("reference");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_profileId_createdAt_idx" ON "WithdrawalRequest"("profileId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WithdrawalRequest_walletId_createdAt_idx" ON "WithdrawalRequest"("walletId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WithdrawalRequest_status_createdAt_idx" ON "WithdrawalRequest"("status", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
