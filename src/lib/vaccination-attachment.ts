import path from "node:path";

export const MAX_VACCINATION_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/**
 * Folga para cabeçalhos e campos do multipart. O corpo é recusado antes de ser
 * lido em memória quando o `Content-Length` ultrapassa este valor.
 */
export const MAX_VACCINATION_UPLOAD_BYTES = MAX_VACCINATION_ATTACHMENT_BYTES + 1024 * 1024;

export const VACCINATION_ATTACHMENT_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface DetectedAttachment {
  extension: "pdf" | "jpg" | "png" | "webp";
  contentType: string;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

function ascii(bytes: Uint8Array, offset: number, length: number) {
  if (bytes.length < offset + length) return "";
  return String.fromCharCode(...Array.from(bytes.subarray(offset, offset + length)));
}

/**
 * Identifica o tipo real pelo cabeçalho do arquivo. O `Content-Type` enviado
 * pelo navegador é apenas uma declaração do cliente e não pode definir como o
 * arquivo será gravado ou servido depois.
 */
export function detectAttachmentType(bytes: Uint8Array): DetectedAttachment | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { extension: "pdf", contentType: "application/pdf" };
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return { extension: "jpg", contentType: "image/jpeg" };
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { extension: "png", contentType: "image/png" };
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return { extension: "webp", contentType: "image/webp" };
  }
  return null;
}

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
