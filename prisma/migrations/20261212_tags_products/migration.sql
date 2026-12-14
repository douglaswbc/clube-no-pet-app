-- Fase 5: tags inteligentes e produtos (sem alterar QR/NFC existentes)
CREATE TABLE IF NOT EXISTS "TagBatch" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'tag',
  "notes" TEXT NOT NULL DEFAULT '',
  "createdBy" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "TagBatch_createdAt_idx" ON "TagBatch"("createdAt");

CREATE TABLE IF NOT EXISTS "Tag" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "publicToken" TEXT NOT NULL,
  "activationCodeHash" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'tag',
  "status" TEXT NOT NULL DEFAULT 'generated',
  "batchId" TEXT,
  "petId" TEXT,
  "ownerUserId" TEXT,
  "partnerName" TEXT NOT NULL DEFAULT '',
  "activatedAt" DATETIME,
  "linkedAt" DATETIME,
  "blockedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Tag_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "TagBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Tag_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Tag_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Tag_publicToken_key" ON "Tag"("publicToken");
CREATE INDEX IF NOT EXISTS "Tag_batchId_status_idx" ON "Tag"("batchId", "status");
CREATE INDEX IF NOT EXISTS "Tag_ownerUserId_idx" ON "Tag"("ownerUserId");
CREATE INDEX IF NOT EXISTS "Tag_petId_idx" ON "Tag"("petId");
CREATE INDEX IF NOT EXISTS "Tag_status_createdAt_idx" ON "Tag"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "TagEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tagId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "actorType" TEXT NOT NULL DEFAULT 'system',
  "actorId" TEXT NOT NULL DEFAULT '',
  "summary" TEXT NOT NULL DEFAULT '',
  "metadata" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TagEvent_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "TagEvent_tagId_createdAt_idx" ON "TagEvent"("tagId", "createdAt");
CREATE INDEX IF NOT EXISTS "TagEvent_type_createdAt_idx" ON "TagEvent"("type", "createdAt");

CREATE TABLE IF NOT EXISTS "Product" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL DEFAULT 'physical',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "priceCents" INTEGER NOT NULL DEFAULT 0,
  "compareAtCents" INTEGER,
  "currency" TEXT NOT NULL DEFAULT 'BRL',
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "Product_slug_key" ON "Product"("slug");
CREATE INDEX IF NOT EXISTS "Product_status_createdAt_idx" ON "Product"("status", "createdAt");
