import { z } from "zod";

export const accountEmailSchema = z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(254);
export const accountEmailCodeSchema = z.string("Informe o código recebido por e-mail.").trim().toUpperCase()
  .regex(/^[A-F0-9]{8}$/, "Informe os 8 caracteres do código enviado por e-mail.");

export const newPasswordSchema = z.string("Informe a nova senha.")
  .min(12, "Use pelo menos 12 caracteres na nova senha.")
  .max(128, "Use até 128 caracteres na senha.");

const currentPassword = z.string("Informe sua senha atual.")
  .min(1, "Informe sua senha atual.")
  .max(128, "Use até 128 caracteres na senha.");

export const changePasswordSchema = z.object({
  currentPassword,
  newPassword: newPasswordSchema,
});

export const setupCodeSchema = z.string("Informe o código individual.").trim()
  .regex(/^(?:[A-Za-z0-9_-]{8}|[A-Za-z0-9_-]{32})$/, "Informe o código completo que você recebeu.");

export const setupPasswordSchema = z.object({
  setupCode: setupCodeSchema,
  newPassword: newPasswordSchema,
});

export const deleteAccountSchema = z.object({
  currentPassword,
  confirmation: z.literal("EXCLUIR", "Digite EXCLUIR para confirmar."),
});
