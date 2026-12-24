-- Vínculo único de indicação (tutor/parceiro), dono do parceiro e comissão do parceiro.
ALTER TABLE "Partner" ADD COLUMN "ownerUserId" TEXT;
CREATE UNIQUE INDEX "Partner_ownerUserId_key" ON "Partner"("ownerUserId");
CREATE INDEX "AcquisitionLead_userId_idx" ON "AcquisitionLead"("userId");

CREATE TABLE "PartnerCommission" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "partnerId" TEXT NOT NULL,
  "userId" TEXT,
  "paymentId" TEXT NOT NULL,
  "billingIntentId" TEXT NOT NULL DEFAULT '',
  "amountCents" INTEGER NOT NULL,
  "percent" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "paidAt" DATETIME,
  "reversedAt" DATETIME,
  CONSTRAINT "PartnerCommission_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PartnerCommission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PartnerCommission_paymentId_key" ON "PartnerCommission"("paymentId");
CREATE INDEX "PartnerCommission_partnerId_status_idx" ON "PartnerCommission"("partnerId", "status");
CREATE INDEX "PartnerCommission_userId_idx" ON "PartnerCommission"("userId");
