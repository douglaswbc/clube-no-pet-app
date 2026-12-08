import path from "node:path";

export const MAX_VACCINATION_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const VACCINATION_ATTACHMENT_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function vaccinationUploadDir() {
  const configured = process.env.VACCINATION_UPLOAD_DIR?.trim();
  return configured
    ? path.resolve(configured)
    : path.join(process.cwd(), "prisma", "uploads", "vaccinations");
}

export function vaccinationAttachmentPath(filename: string) {
  return path.join(/* turbopackIgnore: true */ vaccinationUploadDir(), path.basename(filename));
}

export function attachmentExtension(filename: string) {
  return path.extname(filename).replace(".", "").toLowerCase();
}

export function attachmentContentType(extension: string) {
  switch (extension) {
    case "pdf":
      return "application/pdf";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}
