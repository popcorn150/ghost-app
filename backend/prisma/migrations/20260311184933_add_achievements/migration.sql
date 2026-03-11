-- CreateEnum
CREATE TYPE "AchievementKey" AS ENUM ('MONEY_FLEX', 'ENTERPRENEUR', 'BIG_SPENDER', 'RICHII_VIBEZ', 'READY_TO_GO', 'HAWK_EYE', 'HUSTLER', 'MR_CAUTIOUS', 'TIGHT_ROPE', 'WELL_THAT_WAS_CLOSE');

-- CreateTable
CREATE TABLE "ProfileAchievement" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "key" "AchievementKey" NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "target" INTEGER NOT NULL,
    "unlockedAt" TIMESTAMP(3),
    "claimedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfileAchievement_profileId_unlockedAt_idx" ON "ProfileAchievement"("profileId", "unlockedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileAchievement_profileId_key_key" ON "ProfileAchievement"("profileId", "key");

-- AddForeignKey
ALTER TABLE "ProfileAchievement" ADD CONSTRAINT "ProfileAchievement_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
