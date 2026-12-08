import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  MAX_VACCINATION_ATTACHMENT_BYTES,
  VACCINATION_ATTACHMENT_TYPES,
  attachmentContentType,
  attachmentExtension,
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

  const extension = VACCINATION_ATTACHMENT_TYPES[file.type];
  if (!extension) {
    return NextResponse.json(
      { error: "Envie um arquivo PDF, JPG, PNG ou WebP." },
      { status: 400 }
    );
  }

  const filename = `${randomUUID()}.${extension}`;
  const directory = vaccinationUploadDir();
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(vaccinationAttachmentPath(filename), Buffer.from(await file.arrayBuffer()));
  } catch {
    console.error("Falha ao salvar o anexo da vacina.");
    return NextResponse.json({ error: "Não foi possível salvar o anexo." }, { status: 500 });
  }

  const vaccination = await prisma.vaccination.update({
    where: { id: existing.id },
    data: { attachmentPath: filename },
  });

  if (existing.attachmentPath) {
    await unlink(vaccinationAttachmentPath(existing.attachmentPath)).catch(() => undefined);
  }

  return NextResponse.json({ vaccination }, { status: 201 });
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
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="anexo-vacina.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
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
