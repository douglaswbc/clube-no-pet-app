import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Limite em memória. É rápido e suficiente para rotas públicas de leitura, mas
 * reinicia junto com o processo e não é compartilhado entre instâncias. Para
 * autenticação use `persistentRateLimit`.
 */
export function rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();

  // Evita crescimento indefinido do mapa em rotas públicas.
  if (buckets.size > 5_000) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }

  current.count += 1;
  if (current.count > limit) {
    return { allowed: false, retryAfter: Math.ceil((current.resetAt - now) / 1000) };
  }

  return { allowed: true, retryAfter: 0 };
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}

function bucketKey(rawKey: string) {
  return createHash("sha256").update(rawKey).digest("hex");
}

/**
 * Limite de tentativas persistente (tabela `RateLimitBucket`). Sobrevive a
 * reinicializações e é compartilhado entre processos que usam o mesmo banco.
 * Se o banco estiver indisponível, cai para o limite em memória — nunca deixa
 * a rota sem proteção.
 */
export async function persistentRateLimit(
  rawKey: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfter: number }> {
  const key = bucketKey(rawKey);
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);

  try {
    const current = await prisma.rateLimitBucket.findUnique({ where: { key } });

    if (!current || current.resetAt.getTime() <= now.getTime()) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: { key, count: 1, resetAt },
        update: { count: 1, resetAt },
      });
      return { allowed: true, retryAfter: 0 };
    }

    if (current.count >= limit) {
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((current.resetAt.getTime() - now.getTime()) / 1000)),
      };
    }

    await prisma.rateLimitBucket.updateMany({
      where: { key, resetAt: current.resetAt },
      data: { count: { increment: 1 } },
    });
    return { allowed: true, retryAfter: 0 };
  } catch {
    return rateLimit(`persistent-fallback:${key}`, limit, windowMs);
  }
}

/** Remove tentativas bem-sucedidas antes do fim da janela (ex.: login aceito). */
export async function resetPersistentRateLimit(rawKey: string) {
  resetRateLimit(`persistent-fallback:${bucketKey(rawKey)}`);
  await prisma.rateLimitBucket.deleteMany({ where: { key: bucketKey(rawKey) } }).catch(() => undefined);
}
