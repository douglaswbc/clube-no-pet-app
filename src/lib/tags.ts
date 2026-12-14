import { createHash, randomBytes, randomUUID } from "node:crypto";

export const tagStatuses = [
  "generated","in_production","available","distributed","sold","activated","linked","blocked","replaced","revoked",
] as const;
export type TagStatus = typeof tagStatuses[number];

export const tagStatusLabels: Record<TagStatus, string> = {
  generated: "Gerada",
  in_production: "Em produção",
  available: "Disponível",
  distributed: "Distribuída",
  sold: "Vendida",
  activated: "Ativada",
  linked: "Vinculada",
  blocked: "Bloqueada",
  replaced: "Substituída",
  revoked: "Revogada",
};

export const tagKinds = ["qr","nfc","qr_nfc","collar_tag","other"] as const;
export type TagKind = typeof tagKinds[number];
export const tagKindLabels: Record<TagKind,string> = {
  qr:"QR Code", nfc:"NFC", qr_nfc:"NFC + QR Code", collar_tag:"Coleira com tag", other:"Outro"
};

export function isTagStatus(v: string): v is TagStatus { return (tagStatuses as readonly string[]).includes(v); }
export function isTagKind(v: string): v is TagKind { return (tagKinds as readonly string[]).includes(v); }

export function createTagPublicToken() {
  return randomUUID().replace(/-/g, "") + randomBytes(8).toString("hex"); // 48 hex chars, non-enumerable
}

export function createActivationCode() {
  // Human-friendly, shown once. Not stored in plain text.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  let out = "";
  for (let i=0;i<10;i++) out += alphabet[bytes[i] % alphabet.length];
  return out.slice(0,5) + "-" + out.slice(5);
}

export function hashActivationCode(code: string) {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

export function canTransitionTagStatus(from: TagStatus, to: TagStatus) {
  if (from === to) return true;
  const allowed: Record<TagStatus, TagStatus[]> = {
    generated: ["in_production","available","distributed","sold","revoked"],
    in_production: ["available","distributed","sold","revoked"],
    available: ["distributed","sold","activated","revoked","blocked"],
    distributed: ["sold","activated","revoked","blocked"],
    sold: ["activated","revoked","blocked"],
    activated: ["linked","blocked","replaced","revoked"],
    linked: ["blocked","replaced","revoked","activated"],
    blocked: ["available","replaced","revoked"],
    replaced: ["revoked"],
    revoked: [],
  };
  return allowed[from].includes(to);
}

export function tagPublicPath(token: string) {
  return `/tag/${token}`;
}
