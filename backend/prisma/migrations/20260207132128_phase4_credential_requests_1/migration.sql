/*
  Warnings:

  - Added the required column `receiverId` to the `Message` table without a default value. This is not possible if the table is not empty.
  - Added the required column `type` to the `Message` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'CREDENTIAL_REQUEST', 'SYSTEM');

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "credentialRequestId" TEXT,
ADD COLUMN     "receiverId" TEXT NOT NULL,
ADD COLUMN     "type" "MessageType" NOT NULL;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
