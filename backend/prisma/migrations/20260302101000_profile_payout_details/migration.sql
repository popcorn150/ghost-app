ALTER TABLE "Profile"
  ADD COLUMN "payoutBankName" TEXT,
  ADD COLUMN "payoutAccountNumber" TEXT,
  ADD COLUMN "payoutAccountName" TEXT,
  ADD COLUMN "payoutUpdatedAt" TIMESTAMP(3);
