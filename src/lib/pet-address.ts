import { z } from "zod";

export const cepPattern = /^\d{8}$/;
const formattedCep = /^\d{5}-?\d{3}$/;
const brazilianStates = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export const petAddressSchema = z.object({
  cep: z.string("Informe o CEP como texto.").trim()
    .refine((value) => !value || formattedCep.test(value), "Informe os 8 dígitos do CEP.")
    .transform((value) => value.replace("-", "")),
  addressStreet: z.string("Informe o logradouro como texto.").trim().max(160, "Use até 160 caracteres."),
  addressNumber: z.string("Informe o número como texto.").trim().max(20, "Use até 20 caracteres."),
  addressComplement: z.string("Informe o complemento como texto.").trim().max(100, "Use até 100 caracteres."),
  addressNeighborhood: z.string("Informe o bairro como texto.").trim().max(100, "Use até 100 caracteres."),
  addressCity: z.string("Informe a cidade como texto.").trim().max(100, "Use até 100 caracteres."),
  addressState: z.string("Informe a UF como texto.").trim().toUpperCase()
    .pipe(z.enum(["", ...brazilianStates], "Informe uma UF brasileira válida.")),
});

export type PetAddress = z.input<typeof petAddressSchema>;
export type AddressField = keyof PetAddress;

export const emptyPetAddress: PetAddress = {
  cep: "",
  addressStreet: "",
  addressNumber: "",
  addressComplement: "",
  addressNeighborhood: "",
  addressCity: "",
  addressState: "",
};

export function formatCep(value: string) {
  return value.replace(/^(\d{5})(\d{1,3})$/, "$1-$2");
}
