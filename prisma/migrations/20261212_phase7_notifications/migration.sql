-- Fase 7: canais de notificação, opt-in de WhatsApp, histórico e modelos de e-mail
ALTER TABLE "User" ADD COLUMN "whatsappPhone" TEXT NOT NULL DEFAULT '';
ALTER TABLE "User" ADD COLUMN "whatsappOptInAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "whatsappOptOutAt" DATETIME;

ALTER TABLE "LegalSettings" ADD COLUMN "whatsappCostCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "LegalSettings" ADD COLUMN "whatsappMonthlyBudgetCents" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "Notification" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'transactional',
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL DEFAULT '',
  "url" TEXT NOT NULL DEFAULT '',
  "readAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" DATETIME,
  CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_userId_category_createdAt_idx" ON "Notification"("userId", "category", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_createdAt_idx" ON "Notification"("createdAt");

CREATE TABLE IF NOT EXISTS "NotificationLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'transactional',
  "template" TEXT NOT NULL DEFAULT '',
  "title" TEXT NOT NULL DEFAULT '',
  "body" TEXT NOT NULL DEFAULT '',
  "url" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'pending',
  "provider" TEXT NOT NULL DEFAULT '',
  "providerMessageId" TEXT NOT NULL DEFAULT '',
  "recipient" TEXT NOT NULL DEFAULT '',
  "attempts" INTEGER NOT NULL DEFAULT 1,
  "error" TEXT NOT NULL DEFAULT '',
  "costCents" INTEGER NOT NULL DEFAULT 0,
  "idempotencyKey" TEXT,
  "metadata" TEXT NOT NULL DEFAULT '',
  "sentAt" DATETIME,
  "deliveredAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "NotificationLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "NotificationLog_idempotencyKey_key" ON "NotificationLog"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "NotificationLog_userId_createdAt_idx" ON "NotificationLog"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "NotificationLog_channel_status_createdAt_idx" ON "NotificationLog"("channel", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "NotificationLog_category_createdAt_idx" ON "NotificationLog"("category", "createdAt");
CREATE INDEX IF NOT EXISTS "NotificationLog_status_createdAt_idx" ON "NotificationLog"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "EmailTemplate" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'transactional',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "updatedBy" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE INDEX IF NOT EXISTS "EmailTemplate_category_active_idx" ON "EmailTemplate"("category", "active");
