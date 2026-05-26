/*
  Warnings:

  - Added the required column `playerName` to the `TournamentRegistration` table without a default value. This is not possible if the table is not empty.
  - Added the required column `track` to the `TournamentRegistration` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TournamentRegistrationTrack" AS ENUM ('FREELANCE_GAMER', 'GAMER_GUILD');

-- AlterTable
ALTER TABLE "TournamentRegistration" ADD COLUMN     "avatarUrlSnapshot" TEXT,
ADD COLUMN     "guildName" TEXT,
ADD COLUMN     "playerName" TEXT NOT NULL,
ADD COLUMN     "representativeName" TEXT,
ADD COLUMN     "track" "TournamentRegistrationTrack" NOT NULL;
