import type { PetAddress } from "@/lib/pet-address";

export type TabKey = "rg" | "saude" | "passeio" | "petiscos";

export interface UserInfo {
  id: string;
  email: string;
  nome: string;
}

export interface PetData extends PetAddress {
  id: string;
  userId: string;
  name: string;
  species: "Cão" | "Gato" | string;
  breed: string;
  birthDate: string;
  weight: string;
  photoUrl: string;
  emergencyPhone: string;
  notes: string;
  recoveryToken: string | null;
  recoveryShareAddress: boolean;
  recoveryShareContact: boolean;
}

export interface HealthReminderData {
  id: string;
  petId: string;
  title: string;
  category: "Vacinas" | "Vermífugo" | "Antipulgas" | "Banho & Tosa" | string;
  doneDate: string;
  nextDueDate: string;
  notifyDaysBefore: number;
  notified: boolean;
  completed: boolean;
  notes: string;
  pet: {
    id: string;
    name: string;
    species: string;
  };
}
