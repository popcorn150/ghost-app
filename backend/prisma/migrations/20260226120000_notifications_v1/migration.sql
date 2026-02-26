CREATE TYPE "NotificationType" AS ENUM ('MESSAGE_RECEIVED', 'CREDENTIAL_REQUEST_CREATED', 'CREDENTIAL_REQUEST_CLOSED');

CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "metadata" JSONB,
    "readAt" TIMESTAMP(3),
    "emailedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notification_profileId_createdAt_idx" ON "Notification"("profileId", "createdAt" DESC);
CREATE INDEX "Notification_profileId_readAt_idx" ON "Notification"("profileId", "readAt");
CREATE INDEX "Notification_profileId_emailedAt_readAt_createdAt_idx" ON "Notification"("profileId", "emailedAt", "readAt", "createdAt");

ALTER TABLE "Notification"
ADD CONSTRAINT "Notification_profileId_fkey"
FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
