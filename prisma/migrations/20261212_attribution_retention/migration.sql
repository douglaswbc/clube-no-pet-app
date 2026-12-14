-- Fase 6: retenção dos registros de atribuição de aquisição
ALTER TABLE "LegalSettings" ADD COLUMN "attributionRetentionDays" INTEGER NOT NULL DEFAULT 730;
