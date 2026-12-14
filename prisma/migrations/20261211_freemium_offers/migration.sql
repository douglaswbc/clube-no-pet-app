ALTER TABLE "PlanPrice" ADD COLUMN "providerOfferCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BillingEvent" ADD COLUMN "subscriptionId" TEXT;
DROP INDEX "PlanPrice_provider_providerProductId_idx";
CREATE INDEX "PlanPrice_provider_providerProductId_providerOfferCode_idx"
  ON "PlanPrice"("provider", "providerProductId", "providerOfferCode");
CREATE INDEX "BillingEvent_subscriptionId_receivedAt_idx"
  ON "BillingEvent"("subscriptionId", "receivedAt");
