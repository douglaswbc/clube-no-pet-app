import type { PetAddress } from "@/lib/pet-address";

export type TabKey = "rg" | "saude" | "passeio" | "petiscos";

export interface UserInfo {
  id: string;
  email: string;
  nome: string;
}

export interface PetTutorData {
  id: string;
  petId: string;
  userId: string | null;
  name: string;
  phone: string;
  email: string;
  role: string;
  isPrimary: boolean;
  shareContact: boolean;
}

export interface PetEmergencyInfoData {
  id: string;
  petId: string;
  vetName: string;
  vetClinic: string;
  vetPhone: string;
  microchip: string;
  bloodType: string;
  allergies: string;
  insurance: string;
}

export interface VaccinationData {
  id: string;
  petId: string;
  name: string;
  date: string;
  nextDueDate: string;
  vetName: string;
  notes: string;
  attachmentPath: string;
}

export interface WeightEntryData {
  id: string;
  petId: string;
  date: string;
  weightKg: number;
  note: string;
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
  recoveryShareEmergency: boolean;
  recoveryShareVaccines: boolean;
  recoveryShareNotes: boolean;
  lostMode: boolean;
  lostSince: string;
  lostMessage: string;
  lastSeenAt: string;
  lastSeenNote: string;
  lastSeenMapUrl: string;
  notifySightingViews: boolean;
  notifySightingLocations: boolean;
  notifySightingLostMode: boolean;
  tutors: PetTutorData[];
  emergencyInfo?: PetEmergencyInfoData | null;
  vaccinations?: VaccinationData[];
  weights?: WeightEntryData[];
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
  recurrence: string;
  recurrenceDays: number;
  seriesId: string | null;
  notes: string;
  pet: {
    id: string;
    name: string;
    species: string;
  };
}

export interface ActiveSessionData {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  userAgent: string;
  current: boolean;
}
