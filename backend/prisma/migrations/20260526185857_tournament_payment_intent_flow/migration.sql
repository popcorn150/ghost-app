-- CreateEnum
CREATE TYPE "TournamentPaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "TournamentPaymentIntent" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "amountKobo" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "status" "TournamentPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "track" "TournamentRegistrationTrack" NOT NULL,
    "useGhostUsername" BOOLEAN,
    "useDefaultGuildName" BOOLEAN,
    "playerName" TEXT,
    "guildName" TEXT,
    "representativeName" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TournamentPaymentIntent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TournamentPaymentIntent_reference_key" ON "TournamentPaymentIntent"("reference");

-- CreateIndex
CREATE INDEX "TournamentPaymentIntent_tournamentId_status_createdAt_idx" ON "TournamentPaymentIntent"("tournamentId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TournamentPaymentIntent_profileId_status_createdAt_idx" ON "TournamentPaymentIntent"("profileId", "status", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "TournamentPaymentIntent" ADD CONSTRAINT "TournamentPaymentIntent_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPaymentIntent" ADD CONSTRAINT "TournamentPaymentIntent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
