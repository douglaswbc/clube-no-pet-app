import { z } from "zod";
import { petAddressSchema } from "@/lib/pet-address";

export const MAX_BRAZILIAN_PHONE_DIGITS = 13;

const phoneCharacters = /^\+?(?=[\d\s().-]*\d)[\d\s().-]+$/;
const brazilianPhone = /^(?:55)?\d{10,11}$/;

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

export const emergencyPhoneSchema = z.string("Informe o telefone como texto.")
  .trim()
  .refine((value) => !value || phoneCharacters.test(value), "Use apenas dígitos e separadores de telefone.")
  .transform(phoneDigits)
  .pipe(z.string()
    .max(MAX_BRAZILIAN_PHONE_DIGITS, "Informe no máximo 13 dígitos.")
    .refine((value) => !value || value.length > MAX_BRAZILIAN_PHONE_DIGITS || brazilianPhone.test(value),
      "Informe um telefone brasileiro com DDD e, se desejar, o DDI 55."));

const petDetailsSchema = z.object({
  name: z.string("Informe o nome do pet.").trim().min(1, "Informe o nome do pet."),
  species: z.enum(["Cão", "Gato"], "Selecione Cão ou Gato."),
  breed: z.string("Informe a raça como texto.").trim(),
  birthDate: z.string("Informe uma data de nascimento válida.").trim().refine(
    (value) => !value || z.iso.date().safeParse(value).success,
    "Informe uma data de nascimento válida."
  ),
  weight: z.string("Informe o peso como texto.").trim(),
  photoUrl: z.string("Envie uma foto válida.").trim().max(2_500_000, "A foto é muito grande. Tente uma imagem menor.")
    .refine(
      (value) => !value || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value),
      "Envie a foto como imagem JPG, PNG ou WebP do seu dispositivo."
    ),
  emergencyPhone: emergencyPhoneSchema,
  notes: z.string("Informe as observações como texto.").trim(),
}, "Dados do pet inválidos.");

export const petFormSchema = petDetailsSchema.extend(petAddressSchema.shape);

export const createPetSchema = petDetailsSchema.partial({
  breed: true,
  birthDate: true,
  weight: true,
  photoUrl: true,
  emergencyPhone: true,
  notes: true,
}).extend({
  ...petAddressSchema.partial().shape,
  species: petDetailsSchema.shape.species.default("Cão"),
});

export const updatePetSchema = petFormSchema.partial();

export type PetFormField = keyof z.input<typeof petFormSchema>;
export type PetFormErrors = Partial<Record<PetFormField, string[]>>;
