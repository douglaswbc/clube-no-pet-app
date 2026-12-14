import { z } from "zod";

export const adminDate = z
  .string()
  .refine((value) => {
    if (!value) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T12:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, "Informe uma data válida.")
  .default("");

export function adminDateRange(from: string, to: string) {
  return {
    ...(from ? { gte: new Date(`${from}T00:00:00-03:00`) } : {}),
    ...(to ? { lt: new Date(new Date(`${to}T00:00:00-03:00`).getTime() + 86_400_000) } : {}),
  };
}

export const petFilters = z.object({
  q: z.string().trim().max(120).default(""),
  species: z.string().trim().max(50).default(""),
  breed: z.string().trim().max(120).default(""),
  lost: z.enum(["", "1", "0"]).default(""),
  identity: z.enum(["", "enabled", "missing"]).default(""),
  inconsistent: z.enum(["", "1"]).default(""),
});
