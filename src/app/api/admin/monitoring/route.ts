import { NextResponse } from "next/server";
import { statfs } from "node:fs/promises";
import path from "node:path";
import { getAdminSession } from "@/lib/admin-auth";
import { readBackupInventory } from "@/lib/admin-backups";
import { prisma } from "@/lib/prisma";
import { vaccinationUploadDir } from "@/lib/vaccination-attachment";

function databaseDirectory() {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  return url.startsWith("file:")
    ? path.dirname(path.resolve(process.cwd(), url.slice("file:".length)))
    : process.cwd();
}

async function smallestDisk() {
  // Banco, anexos e código podem estar em volumes diferentes. O painel usa o
  // volume com menos espaço livre, que é o que realmente pode encher primeiro.
  const targets = new Set([databaseDirectory(), vaccinationUploadDir(), process.cwd()]);
  const results = await Promise.all(
    [...targets].map(async (target) => {
      try {
        const info = await statfs(target);
        return { availableBytes: info.bavail * info.bsize, totalBytes: info.blocks * info.bsize };
      } catch {
        return null;
      }
    })
  );
  const available = results.filter((item): item is { availableBytes: number; totalBytes: number } => Boolean(item));
  return available.sort((a, b) => a.availableBytes - b.availableBytes)[0] ?? null;
}

export async function GET() {
  if (!(await getAdminSession("monitoring.read"))) return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  const started = performance.now();
  let databaseOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseOk = true;
  } catch {
    /* Apenas o estado, sem caminhos ou mensagens do driver. */
  }
  const latencyMs = Math.round(performance.now() - started);
  const [backup, disk, runs] = await Promise.all([
    readBackupInventory(),
    smallestDisk(),
    databaseOk
      ? prisma.reminderRun
          .findMany({
            orderBy: [{ startedAt: "desc" }, { id: "desc" }],
            take: 20,
            select: {
              id: true,
              trigger: true,
              startedAt: true,
              finishedAt: true,
              checked: true,
              sentNotifications: true,
              failedSubscriptions: true,
              ok: true,
            },
          })
          .catch(() => null)
      : null,
  ]);
  return NextResponse.json(
    {
      generatedAt: new Date(),
      database: { ok: databaseOk, latencyMs },
      backup,
      backupRetentionDays: Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS ?? 14) || 14),
      disk,
      runs,
      cronStale: !runs?.[0] || Date.now() - runs[0].startedAt.getTime() > 3 * 60 * 60_000,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
