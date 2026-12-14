import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { featureRequired, getUserEntitlements, hasFeature } from "@/lib/entitlements";
import { persistentRateLimit } from "@/lib/rate-limit";
import {
  MAX_VACCINATION_ATTACHMENT_BYTES,
  MAX_VACCINATION_UPLOAD_BYTES,
  attachmentContentType,
  attachmentExtension,
  detectAttachmentType,
  vaccinationAttachmentPath,
  vaccinationUploadDir,
} from "@/lib/vaccination-attachment";

type RouteContext = { params: Promise<{ id: string; vaccinationId: string }> };

async function findVaccination(petId: string, vaccinationId: string, userId: string) {
  return prisma.vaccination.findFirst({
    where: { id: vaccinationId, petId, pet: { userId } },
  });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const uploadLimit = await persistentRateLimit(`vaccination-upload:${user.id}`, 20, 60 * 60 * 1000);
  if (!uploadLimit.allowed) {
    return NextResponse.json(
      { error: "Muitos envios em pouco tempo. Aguarde antes de tentar novamente." },
      { status: 429, headers: { "Retry-After": String(uploadLimit.retryAfter) } }
    );
  }

  const entitlements = await getUserEntitlements(user);
  if (!hasFeature(entitlements, "pet.documents")) {
    return NextResponse.json(featureRequired("pet.documents", entitlements), { status: 403 });
  }

  // Recusa pelo cabeçalho antes de bufferizar o multipart inteiro. Sem isso, um
  // upload muito grande consumiria memória do processo antes do limite de 5 MB.
  const declaredSize = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredSize) && declaredSize > MAX_VACCINATION_UPLOAD_BYTES) {
    return NextResponse.json({ error: "O anexo deve ter no máximo 5 MB." }, { status: 413 });
  }

  const { id, vaccinationId } = await context.params;
  const existing = await findVaccination(id, vaccinationId, user.id);
  if (!existing) return NextResponse.json({ error: "Vacina não encontrada." }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Escolha um arquivo para anexar." }, { status: 400 });
  }
  if (file.size > MAX_VACCINATION_ATTACHMENT_BYTES) {
    return NextResponse.json({ error: "O anexo deve ter no máximo 5 MB." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > MAX_VACCINATION_ATTACHMENT_BYTES) {
    return NextResponse.json({ error: "O anexo deve ter no máximo 5 MB." }, { status: 400 });
  }
  const detected = detectAttachmentType(bytes);
  if (!detected) {
    return NextResponse.json(
      { error: "Envie um arquivo PDF, JPG, PNG ou WebP válido." },
      { status: 400 }
    );
  }

  const filename = `${randomUUID()}.${detected.extension}`;
  const directory = vaccinationUploadDir();
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(vaccinationAttachmentPath(filename), bytes, { mode: 0o600 });
  } catch {
    console.error("Falha ao salvar o anexo da vacina.");
    return NextResponse.json({ error: "Não foi possível salvar o anexo." }, { status: 500 });
  }

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const current = await tx.vaccination.findFirst({
        where: { id: vaccinationId, petId: id, pet: { userId: user.id } },
      });
      if (!current) return { status: 404 } as const;
      const currentEntitlements = await getUserEntitlements(user, tx);
      if (!hasFeature(currentEntitlements, "pet.documents")) return { status: 403 } as const;
      const files = await tx.vaccination.findMany({
        where: { id: { not: current.id }, pet: { userId: user.id }, attachmentPath: { not: "" } },
        select: { attachmentPath: true },
      });
      const sizes = await Promise.all(files.map(async (item) => {
        try {
          return (await stat(vaccinationAttachmentPath(path.basename(item.attachmentPath)))).size;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
          throw error;
        }
      }));
      if (sizes.reduce((sum, size) => sum + size, bytes.byteLength) > currentEntitlements.plan.storageMb * 1024 * 1024) {
        return { status: 409 } as const;
      }
      const vaccination = await tx.vaccination.update({ where: { id: current.id }, data: { attachmentPath: filename } });
      return { status: 201, vaccination, oldFile: current.attachmentPath } as const;
    });
    if (saved.status === 201) {
      if (saved.oldFile) {
        await unlink(vaccinationAttachmentPath(path.basename(saved.oldFile))).catch(() => undefined);
      }
      return NextResponse.json({ vaccination: saved.vaccination }, { status: 201 });
    }
    await unlink(vaccinationAttachmentPath(filename)).catch(() => undefined);
    const message = saved.status === 404 ? "Vacina não encontrada."
      : saved.status === 403 ? "Seu plano não permite enviar anexos." : "Limite de armazenamento do seu plano atingido.";
    return NextResponse.json({ error: message }, { status: saved.status });
  } catch {
    await unlink(vaccinationAttachmentPath(filename)).catch(() => undefined);
    return NextResponse.json({ error: "Não foi possível registrar o anexo." }, { status: 500 });
  }
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id, vaccinationId } = await context.params;
  const vaccination = await findVaccination(id, vaccinationId, user.id);
  if (!vaccination) return NextResponse.json({ error: "Vacina não encontrada." }, { status: 404 });
  if (!vaccination.attachmentPath) {
    return NextResponse.json({ error: "Esta vacina não tem anexo." }, { status: 404 });
  }

  const filename = path.basename(vaccination.attachmentPath);
  let data: Buffer;
  try {
    data = await readFile(vaccinationAttachmentPath(filename));
  } catch {
    return NextResponse.json({ error: "Anexo não encontrado." }, { status: 404 });
  }

  const extension = attachmentExtension(filename);
  const contentType = attachmentContentType(extension);
  const disposition = contentType === "application/pdf" || contentType === "application/octet-stream"
    ? "attachment"
    : "inline";
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${disposition}; filename="anexo-vacina.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id, vaccinationId } = await context.params;
  const existing = await findVaccination(id, vaccinationId, user.id);
  if (!existing) return NextResponse.json({ error: "Vacina não encontrada." }, { status: 404 });

  if (existing.attachmentPath) {
    await unlink(vaccinationAttachmentPath(existing.attachmentPath)).catch(() => undefined);
  }
  const vaccination = await prisma.vaccination.update({
    where: { id: existing.id },
    data: { attachmentPath: "" },
  });

  return NextResponse.json({ vaccination });
}
