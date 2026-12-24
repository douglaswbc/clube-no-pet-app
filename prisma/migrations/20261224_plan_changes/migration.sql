ALTER TABLE "BillingSubscription" ADD COLUMN "pendingPlanId" TEXT;
ALTER TABLE "BillingSubscription" ADD COLUMN "pendingPlanInterval" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BillingSubscription" ADD COLUMN "pendingPlanPriceCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "BillingSubscription" ADD COLUMN "pendingEffectiveAt" DATETIME;
CREATE INDEX "BillingSubscription_pendingPlanId_idx" ON "BillingSubscription"("pendingPlanId");
