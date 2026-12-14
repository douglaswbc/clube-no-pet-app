-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'active',
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "highlight" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "petLimit" INTEGER NOT NULL DEFAULT 1,
    "tutorLimit" INTEGER NOT NULL DEFAULT 1,
    "storageMb" INTEGER NOT NULL DEFAULT 50,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PlanPrice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planId" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "promotionalAmountCents" INTEGER,
    "promotionStartsAt" DATETIME,
    "promotionEndsAt" DATETIME,
    "checkoutUrl" TEXT NOT NULL DEFAULT '',
    "provider" TEXT NOT NULL DEFAULT 'hotmart',
    "providerProductId" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlanPrice_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlanFeature" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planId" TEXT NOT NULL,
    "featureKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "limitValue" INTEGER,
    CONSTRAINT "PlanFeature_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlanGrant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "grantedBy" TEXT NOT NULL DEFAULT '',
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlanGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlanGrant_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "accessCode" TEXT NOT NULL,
    "passwordHash" TEXT,
    "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    "accessOverride" TEXT NOT NULL DEFAULT 'automatic',
    "passwordSetupHash" TEXT,
    "passwordSetupExpiresAt" DATETIME,
    "termsAcceptedAt" DATETIME,
    "termsVersion" TEXT NOT NULL DEFAULT '',
    "emailVerifiedAt" DATETIME,
    "emailVerificationPending" BOOLEAN NOT NULL DEFAULT false,
    "legacyMember" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("accessCode", "accessOverride", "createdAt", "email", "id", "nome", "passwordHash", "passwordSetupExpiresAt", "passwordSetupHash", "sessionVersion", "termsAcceptedAt", "termsVersion") SELECT "accessCode", "accessOverride", "createdAt", "email", "id", "nome", "passwordHash", "passwordSetupExpiresAt", "passwordSetupHash", "sessionVersion", "termsAcceptedAt", "termsVersion" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "new_BillingSubscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL,
    "email" TEXT,
    "status" TEXT NOT NULL,
    "paidUntil" DATETIME,
    "providerStatus" TEXT NOT NULL,
    "providerUpdatedAt" DATETIME NOT NULL,
    "paymentId" TEXT,
    "paymentStatus" TEXT,
    "paymentPeriodAt" DATETIME,
    "paymentUpdatedAt" DATETIME,
    "eventAt" DATETIME NOT NULL,
    "planId" TEXT,
    "externalProductId" TEXT NOT NULL DEFAULT '',
    "planSnapshotName" TEXT NOT NULL DEFAULT '',
    "planSnapshotInterval" TEXT NOT NULL DEFAULT '',
    "planSnapshotPriceCents" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BillingSubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BillingSubscription" ("email", "eventAt", "id", "paidUntil", "paymentId", "paymentPeriodAt", "paymentStatus", "paymentUpdatedAt", "provider", "providerStatus", "providerUpdatedAt", "status", "updatedAt") SELECT "email", "eventAt", "id", "paidUntil", "paymentId", "paymentPeriodAt", "paymentStatus", "paymentUpdatedAt", "provider", "providerStatus", "providerUpdatedAt", "status", "updatedAt" FROM "BillingSubscription";
DROP TABLE "BillingSubscription";
ALTER TABLE "new_BillingSubscription" RENAME TO "BillingSubscription";
CREATE INDEX "BillingSubscription_email_idx" ON "BillingSubscription"("email");
CREATE INDEX "BillingSubscription_planId_idx" ON "BillingSubscription"("planId");
CREATE INDEX "BillingSubscription_provider_externalProductId_idx" ON "BillingSubscription"("provider", "externalProductId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Plan_slug_key" ON "Plan"("slug");

-- CreateIndex
CREATE INDEX "Plan_status_sortOrder_idx" ON "Plan"("status", "sortOrder");

-- CreateIndex
CREATE INDEX "PlanPrice_planId_interval_active_idx" ON "PlanPrice"("planId", "interval", "active");

-- CreateIndex
CREATE INDEX "PlanPrice_provider_providerProductId_idx" ON "PlanPrice"("provider", "providerProductId");

-- CreateIndex
CREATE INDEX "PlanFeature_planId_idx" ON "PlanFeature"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "PlanFeature_planId_featureKey_key" ON "PlanFeature"("planId", "featureKey");

-- CreateIndex
CREATE INDEX "PlanGrant_userId_expiresAt_idx" ON "PlanGrant"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "PlanGrant_planId_idx" ON "PlanGrant"("planId");
