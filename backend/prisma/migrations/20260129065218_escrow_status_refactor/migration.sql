/*
  Warnings:

  - The values [FUNDS_HELD,CREDENTIALS_REVEALED,RELEASED] on the enum `EscrowStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "EscrowStatus_new" AS ENUM ('IN_ESCROW', 'CONFIRMED', 'AUTO_RELEASED', 'FROZEN');
ALTER TABLE "Escrow" ALTER COLUMN "status" TYPE "EscrowStatus_new" USING ("status"::text::"EscrowStatus_new");
ALTER TYPE "EscrowStatus" RENAME TO "EscrowStatus_old";
ALTER TYPE "EscrowStatus_new" RENAME TO "EscrowStatus";
DROP TYPE "public"."EscrowStatus_old";
COMMIT;
