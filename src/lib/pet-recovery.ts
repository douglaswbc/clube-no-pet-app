import { petFormSchema } from "@/lib/pet-form";

export function formatPetId(id: string) {
  return id.slice(-6).toUpperCase();
}

export function petRecoveryPath(token: string) {
  return `/encontrado/${token}`;
}

export function recoveryDialNumber(value: string) {
  const phone = petFormSchema.shape.emergencyPhone.safeParse(value);
  if (!phone.success || !phone.data) return "";
  return phone.data.length <= 11 ? `+55${phone.data}` : `+${phone.data}`;
}
