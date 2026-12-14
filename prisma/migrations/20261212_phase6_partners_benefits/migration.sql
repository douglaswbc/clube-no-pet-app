-- Fase 6: parceiros, benefícios, resgates e aquisição
CREATE TABLE "Partner" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "legalName" TEXT NOT NULL DEFAULT '',
  "cnpj" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "logoUrl" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "state" TEXT NOT NULL DEFAULT '',
  "address" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "whatsapp" TEXT NOT NULL DEFAULT '',
  "website" TEXT NOT NULL DEFAULT '',
  "instagram" TEXT NOT NULL DEFAULT '',
  "openingHours" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "startedAt" DATETIME,
  "contactName" TEXT NOT NULL DEFAULT '',
  "internalNotes" TEXT NOT NULL DEFAULT '',
  "referralCode" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "Partner_slug_key" ON "Partner"("slug");
CREATE UNIQUE INDEX "Partner_referralCode_key" ON "Partner"("referralCode");
CREATE INDEX "Partner_status_city_idx" ON "Partner"("status", "city");
CREATE INDEX "Partner_category_idx" ON "Partner"("category");

CREATE TABLE "Benefit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "partnerId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "imageUrl" TEXT NOT NULL DEFAULT '',
  "rules" TEXT NOT NULL DEFAULT '',
  "benefitType" TEXT NOT NULL DEFAULT 'discount_percent',
  "discountPercent" INTEGER,
  "discountValueCents" INTEGER,
  "promoCode" TEXT NOT NULL DEFAULT '',
  "eligiblePlans" TEXT NOT NULL DEFAULT 'all',
  "city" TEXT NOT NULL DEFAULT '',
  "state" TEXT NOT NULL DEFAULT '',
  "startsAt" DATETIME,
  "endsAt" DATETIME,
  "quantityTotal" INTEGER,
  "quantityUsed" INTEGER NOT NULL DEFAULT 0,
  "limitPerUser" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Benefit_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Benefit_partnerId_status_idx" ON "Benefit"("partnerId", "status");
CREATE INDEX "Benefit_status_startsAt_endsAt_idx" ON "Benefit"("status", "startsAt", "endsAt");

CREATE TABLE "BenefitRedemption" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "benefitId" TEXT NOT NULL,
  "partnerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'confirmed',
  "redeemedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT NOT NULL DEFAULT '',
  CONSTRAINT "BenefitRedemption_benefitId_fkey" FOREIGN KEY ("benefitId") REFERENCES "Benefit" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BenefitRedemption_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BenefitRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BenefitRedemption_code_key" ON "BenefitRedemption"("code");
CREATE INDEX "BenefitRedemption_userId_redeemedAt_idx" ON "BenefitRedemption"("userId", "redeemedAt");
CREATE INDEX "BenefitRedemption_benefitId_redeemedAt_idx" ON "BenefitRedemption"("benefitId", "redeemedAt");
CREATE INDEX "BenefitRedemption_partnerId_redeemedAt_idx" ON "BenefitRedemption"("partnerId", "redeemedAt");

CREATE TABLE "Campaign" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'affiliate',
  "source" TEXT NOT NULL DEFAULT '',
  "medium" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "partnerId" TEXT,
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Campaign_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Campaign_slug_key" ON "Campaign"("slug");
CREATE INDEX "Campaign_status_kind_idx" ON "Campaign"("status", "kind");

CREATE TABLE "AcquisitionLead" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "campaignId" TEXT,
  "partnerId" TEXT,
  "source" TEXT NOT NULL DEFAULT '',
  "medium" TEXT NOT NULL DEFAULT '',
  "code" TEXT NOT NULL DEFAULT '',
  "landingPath" TEXT NOT NULL DEFAULT '',
  "signupAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" TEXT NOT NULL DEFAULT '',
  CONSTRAINT "AcquisitionLead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AcquisitionLead_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AcquisitionLead_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "AcquisitionLead_partnerId_signupAt_idx" ON "AcquisitionLead"("partnerId", "signupAt");
CREATE INDEX "AcquisitionLead_campaignId_signupAt_idx" ON "AcquisitionLead"("campaignId", "signupAt");
CREATE INDEX "AcquisitionLead_source_signupAt_idx" ON "AcquisitionLead"("source", "signupAt");

-- Vínculo opcional de lote de tags a parceiro
ALTER TABLE "TagBatch" ADD COLUMN "partnerId" TEXT REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "TagBatch_partnerId_idx" ON "TagBatch"("partnerId");
