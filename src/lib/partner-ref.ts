import { randomBytes } from "node:crypto";

export function normalizeReferralCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32);
}

export function createReferralCode(prefix = "CNP") {
  return prefix + "-" + randomBytes(4).toString("hex").toUpperCase();
}

export { slugify } from "./slug";
