import { z } from "zod";
import { emergencyPhoneSchema } from "@/lib/pet-form";
import type { PetTutorData } from "@/types/app";

export const TUTOR_ROLES = ["Tutor principal", "Tutor", "Cuidador"] as const;
export const MAX_PET_TUTORS = 5;

const tutorEmail = z.string("Informe o e-mail como texto.")
  .trim()
  .toLowerCase()
  .max(254, "Use até 254 caracteres no e-mail.")
  .refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Informe um e-mail válido."
  );

export const tutorSchema = z.object({
  name: z.string("Informe o nome do tutor.")
    .trim()
    .min(1, "Informe o nome do tutor.")
    .max(80, "Use até 80 caracteres no nome."),
  phone: emergencyPhoneSchema,
  email: tutorEmail,
  role: z.enum(TUTOR_ROLES, "Selecione um papel válido.").default("Tutor"),
  isPrimary: z.boolean().default(false),
  // Compartilhar contato na página pública é opt-in explícito (LGPD).
  shareContact: z.boolean().default(false),
});

export const tutorsSchema = z.array(tutorSchema)
  .max(MAX_PET_TUTORS, `Cadastre no máximo ${MAX_PET_TUTORS} tutores.`)
  .superRefine((tutors, context) => {
    if (tutors.filter((tutor) => tutor.isPrimary).length > 1) {
      context.addIssue({
        code: "custom",
        message: "Escolha apenas um tutor principal.",
      });
    }
  });

export type TutorInput = z.infer<typeof tutorSchema>;

export interface TutorDraft extends TutorInput {
  key: string;
}

export interface TutorFallback {
  name: string;
  email?: string;
  phone?: string;
  shareContact?: boolean;
}

export function defaultPrimaryTutor(fallback: TutorFallback): TutorInput {
  return {
    name: fallback.name,
    phone: fallback.phone ?? "",
    email: fallback.email ?? "",
    role: "Tutor principal",
    isPrimary: true,
    shareContact: fallback.shareContact ?? false,
  };
}

function normalizeRole(role: string): TutorInput["role"] {
  return TUTOR_ROLES.includes(role as TutorInput["role"])
    ? (role as TutorInput["role"])
    : "Tutor";
}

export function toTutorDrafts(tutors: PetTutorData[], fallback: TutorFallback): TutorDraft[] {
  if (!tutors.length) {
    return [{ key: "primary", ...defaultPrimaryTutor(fallback) }];
  }

  return tutors.map((tutor, index) => ({
    key: tutor.id || `tutor-${index}`,
    name: tutor.name,
    phone: tutor.phone,
    email: tutor.email,
    role: normalizeRole(tutor.role),
    isPrimary: tutor.isPrimary,
    shareContact: tutor.shareContact,
  }));
}

export function newTutorDraft(): TutorDraft {
  const key = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `tutor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return {
    key,
    name: "",
    phone: "",
    email: "",
    role: "Tutor",
    isPrimary: false,
    shareContact: false,
  };
}

export function tutorsToPayload(tutors: TutorDraft[]): TutorInput[] {
  return tutors.map(({ key: _key, ...tutor }) => tutor);
}


export function normalizeTutors(tutors: TutorInput[] | undefined, fallback: TutorFallback): TutorInput[] {
  if (!tutors?.length) return [defaultPrimaryTutor(fallback)];

  const requestedPrimary = tutors.findIndex((tutor) => tutor.isPrimary);
  const primaryIndex = requestedPrimary >= 0 ? requestedPrimary : 0;

  return tutors.map((tutor, index) => ({
    ...tutor,
    isPrimary: index === primaryIndex,
  }));
}

export function primaryTutor<T extends { isPrimary: boolean }>(tutors: T[]): T | undefined {
  return tutors.find((tutor) => tutor.isPrimary) ?? tutors[0];
}

export function hasShareableTutorPhone(tutors: { phone: string; shareContact: boolean }[]): boolean {
  return tutors.some((tutor) => tutor.shareContact && Boolean(tutor.phone));
}
