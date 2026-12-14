import { lstat, readdir } from "node:fs/promises";
import path from "node:path";

export async function readBackupInventory() {
  // Backups pertencem ao volume operacional e nunca devem entrar no artefato do servidor.
  const directory = path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    process.env.BACKUP_DIR?.trim() || "backups",
  );
  try {
    const entries = await readdir(/* turbopackIgnore: true */ directory, { withFileTypes: true });
    const candidates = entries.filter((entry) => entry.isFile() && /^clube-\d{8}T\d{6}Z\.db$/.test(entry.name));
    const backups = await Promise.all(
      candidates
        .sort((a, b) => b.name.localeCompare(a.name))
        .slice(0, 20)
        .map(async (entry) => {
          const info = await lstat(
            /* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ directory, entry.name),
          );
          if (!info.isFile() || info.isSymbolicLink()) return null;
          const stamp = entry.name.slice(6, -3);
          const uploads = entries.some((item) => item.name === `uploads-${stamp}` && item.isDirectory());
          return { name: entry.name, sizeBytes: info.size, modifiedAt: info.mtime.toISOString(), uploads };
        }),
    );
    return { readable: true, total: candidates.length, backups: backups.filter((entry) => entry !== null) };
  } catch {
    return { readable: false, total: null, backups: [] };
  }
}
