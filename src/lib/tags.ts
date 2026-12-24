import { createHash, randomBytes, randomUUID } from "node:crypto";

export {
  tagStatuses,
  tagStatusLabels,
  tagKinds,
  tagKindLabels,
  isTagStatus,
  isTagKind,
  canTransitionTagStatus,
} from "./tag-status";
export type { TagStatus, TagKind } from "./tag-status";

export function createTagPublicToken() {
  return randomUUID().replace(/-/g, "") + randomBytes(8).toString("hex"); // 48 hex chars, non-enumerable
}

export function createActivationCode() {
  // Human-friendly, shown once. Not stored in plain text.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i++) out += alphabet[bytes[i] % alphabet.length];
  return out.slice(0, 5) + "-" + out.slice(5);
}

export function hashActivationCode(code: string) {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

export function tagPublicPath(token: string) {
  return `/tag/${token}`;
}
