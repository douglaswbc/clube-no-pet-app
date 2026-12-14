-- Fase 8: limite de tentativas persistente (compartilhado entre processos).
-- A chave guardada é um hash SHA-256; nenhum identificador pessoal em texto claro.

CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" DATETIME NOT NULL
);

CREATE INDEX "RateLimitBucket_resetAt_idx" ON "RateLimitBucket"("resetAt");
