import { lstat, readdir, unlink } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { vaccinationAttachmentPath, vaccinationUploadDir } from "@/lib/vaccination-attachment";

/**
 * Remove os arquivos de anexo de vacina do disco. A exclusão no banco acontece
 * em cascata, por isso os caminhos precisam ser coletados antes da remoção.
 */
export async function deleteVaccinationFiles(filenames: Array<string | null | undefined>) {
  let removed = 0;
  for (const filename of filenames) {
    if (!filename) continue;
    try {
      await unlink(vaccinationAttachmentPath(filename));
      removed += 1;
    } catch {
      // Arquivo já removido ou inacessível: a exclusão do registro continua.
    }
  }
  return removed;
}

export async function listPetAttachmentFiles(petId: string) {
  const vaccinations = await prisma.vaccination.findMany({
    where: { petId, attachmentPath: { not: "" } },
    select: { attachmentPath: true },
  });
  return vaccinations.map(({ attachmentPath }) => attachmentPath);
}

export async function listUserAttachmentFiles(userId: string) {
  const vaccinations = await prisma.vaccination.findMany({
    where: { pet: { userId }, attachmentPath: { not: "" } },
    select: { attachmentPath: true },
  });
  return vaccinations.map(({ attachmentPath }) => attachmentPath);
}

export async function deletePetAttachments(petId: string) {
  return deleteVaccinationFiles(await listPetAttachmentFiles(petId));
}

export async function deleteUserAttachments(userId: string) {
  return deleteVaccinationFiles(await listUserAttachmentFiles(userId));
}

/**
 * Remove arquivos que não pertencem a nenhum registro de vacina. Arquivos
 * recentes são preservados para não apagar um upload em andamento.
 */
export async function cleanupOrphanVaccinationFiles(graceMs = 24 * 60 * 60 * 1000) {
  const directory = vaccinationUploadDir();
  let entries: string[];
  try {
    entries = await readdir(directory);
  } catch {
    return { removed: 0, kept: 0 };
  }

  const referenced = new Set(
    (await prisma.vaccination.findMany({
      where: { attachmentPath: { not: "" } },
      select: { attachmentPath: true },
    })).map(({ attachmentPath }) => attachmentPath)
  );

  let removed = 0;
  let kept = 0;
  const now = Date.now();
  for (const entry of entries) {
    if (referenced.has(entry)) {
      kept += 1;
      continue;
    }
    try {
      const info = await lstat(vaccinationAttachmentPath(entry));
      // Não segue links simbólicos: a limpeza só remove arquivos regulares
      // dentro do diretório de anexos.
      if (info.isSymbolicLink() || !info.isFile() || now - info.mtimeMs < graceMs) continue;
      await unlink(vaccinationAttachmentPath(entry));
      removed += 1;
    } catch {
      // Ignora entradas que desapareceram durante a limpeza.
    }
  }
  return { removed, kept };
}
