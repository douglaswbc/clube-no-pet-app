-- Fase 8: controles explícitos de compartilhamento na página pública do pet.
-- Por padrão, ficha de emergência, vacinas e observações ficam privadas. O tutor
-- ativa cada bloco individualmente na aba Identidade Digital Pet.

ALTER TABLE "Pet" ADD COLUMN "recoveryShareEmergency" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Pet" ADD COLUMN "recoveryShareVaccines" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Pet" ADD COLUMN "recoveryShareNotes" BOOLEAN NOT NULL DEFAULT false;
