import { z } from "zod";
import { tagKinds, tagStatuses } from "@/lib/tags";

export const createBatchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  kind: z.enum(tagKinds).default("qr_nfc"),
  quantity: z.coerce.number().int().min(1).max(200),
  notes: z.string().trim().max(500).default(""),
  partnerName: z.string().trim().max(120).default(""),
  partnerId: z.string().trim().max(100).optional().default(""),
});

export const updateTagStatusSchema = z.object({
  status: z.enum(tagStatuses),
  reason: z.string().trim().min(3).max(300),
  petId: z.string().trim().max(100).optional(),
});

export const activateTagSchema = z.object({
  code: z.string().trim().min(4).max(40),
  petId: z.string().trim().min(1).max(100),
});

export const linkTagSchema = z.object({
  petId: z.string().trim().min(1).max(100),
});

export const blockTagSchema = z.object({
  reason: z.string().trim().min(3).max(300).optional(),
});
