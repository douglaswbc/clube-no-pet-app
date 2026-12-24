"use client";

import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useRef, useState, useEffect } from "react";
import {
  Camera,
  Download,
  Edit3,
  Plus,
  Trash2,
  Phone,
  Scale,
  Calendar,
  FileText,
  PawPrint,
  X,
  CalendarClock,
  Share2,
  Printer,
  HeartPulse,
  QrCode,
  Syringe,
  IdCard,
  Mail,
  MapPin,
} from "lucide-react";
import SectionTabs from "@/components/SectionTabs";
import type { HealthReminderData, PetData, PetTutorData } from "@/types/app";
import { z } from "zod";
import PetAddressFields from "@/components/tabs/PetAddressFields";
import PetRecoverySettings from "@/components/tabs/PetRecoverySettings";
import PetTutorsFields from "@/components/tabs/PetTutorsFields";
import LostPetSettings from "@/components/tabs/LostPetSettings";
import PetEmergencyCard from "@/components/tabs/PetEmergencyCard";
import PetVaccinations from "@/components/tabs/PetVaccinations";
import PetWeights from "@/components/tabs/PetWeights";
import PetSightings from "@/components/tabs/PetSightings";
import { emptyPetAddress, formatCep, type PetAddress } from "@/lib/pet-address";
import { formatPetId, petRecoveryPath } from "@/lib/pet-recovery";
import {
  petFormSchema,
  type PetFormErrors,
  type PetFormField,
} from "@/lib/pet-form";
import {
  primaryTutor,
  toTutorDrafts,
  tutorSchema,
  tutorsToPayload,
  type TutorDraft,
} from "@/lib/pet-tutor";

export type Pet = PetData;

interface RgPetTabProps {
  tutorName: string;
  tutorEmail: string;
  pets: Pet[];
  selectedPetId: string;
  onSelectPet: (id: string) => void;
  onPetSaved: (pet: Pet) => void;
  onPetDeleted: (id: string) => void;
  onCreateReminder?: (id: string) => void;
  onViewHealth?: (id: string) => void;
  onEditingChange?: (editing: boolean, dirty: boolean) => void;
  initialSection?: string;
  onSectionChange?: (section: string) => void;
}

const rgSections = new Set(["rg", "emergencia", "vacinas", "peso", "identificacao", "localizacoes"]);

function formatBirthDate(dateStr: string): string {
  if (!dateStr) return "Não informado";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return dateStr;
}

function dueChip(dateStr: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const diffDays = Math.round((Date.parse(dateStr) - Date.parse(today)) / 86_400_000);

  if (diffDays < 0) {
    return {
      label: `Atrasado ${Math.abs(diffDays)}d`,
      tone: "border-[#C86432]/30 bg-[#C86432]/15 text-[#934620]",
    };
  }
  if (diffDays === 0) {
    return { label: "Hoje", tone: "border-[#C86432] bg-[#C86432] text-white" };
  }
  if (diffDays === 1) {
    return { label: "Amanhã", tone: "border-[#DF8A58] bg-[#DF8A58] text-white" };
  }
  return {
    label: `Em ${diffDays} dias`,
    tone: "border-[#8C9A76]/30 bg-[#8C9A76]/15 text-[#533827]",
  };
}

async function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 420;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas indisponível"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => reject(new Error("Erro ao carregar imagem"));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error("Erro ao ler arquivo"));
    reader.readAsDataURL(file);
  });
}

export default function RgPetTab({
  tutorName,
  tutorEmail,
  pets,
  selectedPetId,
  onSelectPet,
  onPetSaved,
  onPetDeleted,
  onCreateReminder,
  onViewHealth,
  onEditingChange,
  initialSection,
  onSectionChange,
}: RgPetTabProps) {
  const activePet = pets.find((p) => p.id === selectedPetId) || pets[0] || null;
  const activePetId = activePet?.id;
  const recoveryToken = activePet?.recoveryToken;
  const activeTutors: PetTutorData[] = activePet?.tutors?.length
    ? activePet.tutors
    : activePet
      ? [{
          id: `fallback-${activePet.id}`,
          petId: activePet.id,
          userId: null,
          name: tutorName,
          phone: activePet.emergencyPhone,
          email: tutorEmail,
          role: "Tutor principal",
          isPrimary: true,
          shareContact: activePet.recoveryShareContact,
        }]
      : [];
  const activePrimaryTutor = primaryTutor(activeTutors);

  const [isEditing, setIsEditing] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [activeSection, setActiveSection] = useState(() =>
    initialSection && rgSections.has(initialSection) ? initialSection : "rg"
  );

  useEffect(() => {
    if (initialSection && rgSections.has(initialSection) && initialSection !== activeSection) {
      setActiveSection(initialSection);
    }
    // Sincroniza apenas quando a prop muda (deep link/voltar/avançar).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSection]);

  function changeSection(section: string) {
    setActiveSection(section);
    onSectionChange?.(section);
  }
  const pendingInitialSection = useRef(
    initialSection && rgSections.has(initialSection) ? initialSection : ""
  );
  const [editingPetId, setEditingPetId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<"Cão" | "Gato">("Cão");
  const [breed, setBreed] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [weight, setWeight] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [tutors, setTutors] = useState<TutorDraft[]>([]);
  const [notes, setNotes] = useState("");
  const [address, setAddress] = useState<PetAddress>(emptyPetAddress);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<PetFormErrors>({});
  const [photoError, setPhotoError] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [newPetId, setNewPetId] = useState("");
  const [recoveryQr, setRecoveryQr] = useState<{ token: string; url: string; image?: string }>();
  const currentQr = recoveryQr?.token === recoveryToken ? recoveryQr : undefined;
  const qrImage = currentQr?.image;
  const qrError = Boolean(currentQr && !qrImage);
  const [care, setCare] = useState<{
    petId: string;
    reminder?: HealthReminderData;
    unavailable?: boolean;
  }>();

  const cardRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!recoveryToken) return;
    let current = true;
    const url = new URL(petRecoveryPath(recoveryToken), window.location.origin).href;
    void import("qrcode")
      .then(({ toDataURL }) => toDataURL(url, { width: 360, margin: 4, errorCorrectionLevel: "M" }))
      .then((image) => {
        if (current) setRecoveryQr({ token: recoveryToken, url, image });
      })
      .catch(() => {
        if (current) setRecoveryQr({ token: recoveryToken, url });
      });
    return () => { current = false; };
  }, [recoveryToken]);

  useEffect(() => {
    if (pendingInitialSection.current) {
      setActiveSection(pendingInitialSection.current);
      pendingInitialSection.current = "";
      return;
    }
    setActiveSection("rg");
  }, [activePetId, isEditing]);

  useEffect(() => {
    onEditingChange?.(isEditing, isEditing && formDirty);
  }, [isEditing, formDirty, onEditingChange]);

  const confirmDiscard = async () => {
    if (!formDirty) return true;
    return confirmAction({
      title: "Descartar alterações?",
      description: "As alterações não salvas deste pet serão perdidas.",
      confirmLabel: "Descartar",
      tone: "danger",
    });
  };

  const closeEditor = async () => {
    if (!(await confirmDiscard())) return;
    setIsEditing(false);
    setFormDirty(false);
  };

  const clearFieldError = (field: PetFormField) => {
    setFieldErrors((current) => current[field] ? { ...current, [field]: undefined } : current);
  };

  const reportFieldErrors = (errors: PetFormErrors) => {
    setFieldErrors(errors);
    if (detailsRef.current && Object.keys(errors).some((field) =>
      field !== "name" && field !== "species" && !Object.hasOwn(emptyPetAddress, field)
    )) {
      detailsRef.current.open = true;
    }
  };

  const fieldProps = (field: PetFormField, hint?: string) => ({
    "aria-invalid": Boolean(fieldErrors[field]),
    "aria-describedby": [hint, fieldErrors[field] && `pet-error-${field}`].filter(Boolean).join(" ") || undefined,
  });

  const fieldError = (field: PetFormField) => fieldErrors[field]?.[0] && (
    <p id={`pet-error-${field}`} role="alert" className="mt-1 text-sm text-[#934620]">
      {fieldErrors[field][0]}
    </p>
  );

  useEffect(() => {
    if (!activePetId) return;
    const controller = new AbortController();
    async function loadNextCare(petId: string) {
      try {
        const res = await fetch(`/api/reminders?${new URLSearchParams({ petId })}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Falha ao carregar cuidados");
        const { reminders }: { reminders: HealthReminderData[] } = await res.json();
        if (!controller.signal.aborted) {
          setCare({ petId, reminder: reminders.find((item) => !item.completed && item.nextDueDate) });
        }
      } catch {
        if (!controller.signal.aborted) setCare({ petId, unavailable: true });
      }
    }
    void loadNextCare(activePetId);
    return () => controller.abort();
  }, [activePetId]);

  const startNewPet = async () => {
    if (!(await confirmDiscard())) return;
    setEditingPetId(null);
    setName("");
    setSpecies("Cão");
    setBreed("");
    setBirthDate("");
    setWeight("");
    setPhotoUrl("");
    setTutors(toTutorDrafts([], { name: tutorName, email: tutorEmail, phone: "", shareContact: false }));
    setNotes("");
    setAddress(emptyPetAddress);
    setFieldErrors({});
    setPhotoError("");
    setFormDirty(false);
    setIsEditing(true);
  };

  const startEditPet = async (pet: Pet) => {
    if (!(await confirmDiscard())) return;
    setEditingPetId(pet.id);
    setName(pet.name);
    setSpecies(pet.species === "Gato" ? "Gato" : "Cão");
    setBreed(pet.breed);
    setBirthDate(pet.birthDate);
    setWeight(pet.weight);
    setPhotoUrl(pet.photoUrl);
    setTutors(toTutorDrafts(pet.tutors ?? [], {
      name: tutorName,
      email: tutorEmail,
      phone: pet.emergencyPhone,
      shareContact: pet.recoveryShareContact,
    }));
    setNotes(pet.notes);
    setAddress({
      cep: pet.cep ?? "",
      addressStreet: pet.addressStreet ?? "",
      addressNumber: pet.addressNumber ?? "",
      addressComplement: pet.addressComplement ?? "",
      addressNeighborhood: pet.addressNeighborhood ?? "",
      addressCity: pet.addressCity ?? "",
      addressState: pet.addressState ?? "",
    });
    setFieldErrors({});
    setPhotoError("");
    setFormDirty(false);
    setIsEditing(true);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError("");
    clearFieldError("photoUrl");
    setPhotoLoading(true);
    try {
      const compressed = await compressImageToBase64(file);
      setPhotoUrl(compressed);
    } catch {
      setPhotoError("Não foi possível processar essa foto. Tente outra imagem.");
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleSavePet = async (e: React.FormEvent) => {
    e.preventDefault();
    const primaryKey = tutors.find((tutor) => tutor.isPrimary)?.key ?? tutors[0]?.key;
    const normalizedTutors = tutors.map((tutor) => ({
      ...tutor,
      isPrimary: tutor.key === primaryKey,
    }));

    for (const [index, tutor] of normalizedTutors.entries()) {
      const parsedTutor = tutorSchema.safeParse(tutor);
      if (!parsedTutor.success) {
        notify.error(`Tutor ${index + 1}: ${parsedTutor.error.issues[0].message}`);
        return;
      }
    }

    const primary = normalizedTutors.find((tutor) => tutor.isPrimary) ?? normalizedTutors[0];
    const emergencyPhone = primary?.phone ?? "";
    const parsed = petFormSchema.safeParse({
      name,
      species,
      breed,
      birthDate,
      weight,
      photoUrl,
      emergencyPhone,
      notes,
      ...address,
    });
    if (!parsed.success) {
      reportFieldErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setFieldErrors({});
    setSaving(true);

    try {
      const endpoint = editingPetId ? `/api/pets/${editingPetId}` : "/api/pets";
      const method = editingPetId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          tutors: tutorsToPayload(normalizedTutors),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
          reportFieldErrors(data.fieldErrors);
        } else {
          notify.error(data.error || "Erro ao salvar dados do pet.");
        }
        return;
      }

      onPetSaved(data.pet);
      if (!editingPetId) setNewPetId(data.pet.id);
      setFormDirty(false);
      setIsEditing(false);
      notify.success("RG do pet salvo com sucesso!");
    } catch {
      notify.error("Erro de conexão ao salvar o pet.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePet = async (pet: Pet) => {
    if (
      !(await confirmAction({
        title: `Excluir ${pet.name}?`,
        description: "Os lembretes de saúde e os registros de localização deste pet também serão removidos.",
        confirmLabel: "Excluir pet",
        tone: "danger",
      }))
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/pets/${pet.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Falha ao remover pet");
      onPetDeleted(pet.id);
      setFormDirty(false);
      setIsEditing(false);
      notify.success("Pet removido.");
    } catch {
      notify.error("Não foi possível remover o pet.");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (!activePet) return;
    const url = currentQr?.url ?? (recoveryToken ? new URL(petRecoveryPath(recoveryToken), window.location.origin).href : "");
    const text = `Identidade Digital Pet de ${activePet.name} • Clube Nó Pet${url ? ` — ${url}` : ""}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `RG de ${activePet.name}`, text, url: url || undefined });
        return;
      }
      await navigator.clipboard.writeText(text);
      notify.success("Link do RG copiado para compartilhar.");
    } catch {
      // Compartilhamento cancelado pelo usuário.
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current || !activePet || (recoveryToken && !qrImage)) return;
    setDownloading(true);
    try {
      // Carregado sob demanda: a biblioteca de captura só é necessária ao baixar o RG.
      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: "#FAF7F2",
        useCORS: true,
        logging: false,
      });

      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const safeName = activePet.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      link.download = `rg-oficial-${safeName || "pet"}.png`;
      link.href = dataUrl;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();

      notify.success("RG em PNG baixado!");
    } catch (err) {
      console.error("Erro ao gerar PNG do RG:", err);
      notify.error("Não foi possível gerar a imagem PNG do RG.");
    } finally {
      setDownloading(false);
    }
  };

  const sectionTabs = activePet
    ? [
        { id: "rg", label: "RG", icon: IdCard },
        { id: "emergencia", label: "Emergência", icon: HeartPulse },
        {
          id: "vacinas",
          label: "Vacinas",
          icon: Syringe,
          badge: activePet.vaccinations?.length ?? 0,
        },
        {
          id: "peso",
          label: "Peso",
          icon: Scale,
          badge: activePet.weights?.length ?? 0,
        },
        {
          id: "identificacao",
          label: "Identificação",
          icon: QrCode,
          alert: activePet.lostMode,
        },
        {
          id: "localizacoes",
          label: "Localizações",
          icon: MapPin,
        },
      ]
    : [];

  const nextCareChip = care && activePet && care.petId === activePet.id && care.reminder
    ? dueChip(care.reminder.nextDueDate)
    : null;

  return (
    <div className="space-y-5">
      {/* Top Pet Selector Bar */}
      {pets.length > 0 && <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {pets.map((pet) => {
            const selected = activePet?.id === pet.id && !isEditing;
            return (
              <button
                key={pet.id}
                type="button"
                aria-pressed={selected}
                disabled={saving || photoLoading}
                onClick={async () => {
                  if (!(await confirmDiscard())) return;
                  setFormDirty(false);
                  onSelectPet(pet.id);
                  setIsEditing(false);
                }}
                className={`flex min-h-11 items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors border shrink-0 ${
                  selected
                    ? "bg-[#9D4825] text-white border-[#9D4825] shadow-xs"
                    : "bg-white text-[#533827] border-[#533827]/15 hover:border-[#DF8A58]"
                }`}
              >
                <span>{pet.species === "Gato" ? "🐱" : "🐶"}</span>
                <span>{pet.name}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={startNewPet}
          disabled={saving || photoLoading}
          className="club-button club-button-secondary"
        >
          <Plus className="h-3.5 w-3.5" />
          Novo Pet
        </button>
      </div>}


      {/* RG Card Preview OR Form */}
      {!isEditing && !activePet ? (
        <section className="rounded-2xl border border-[#533827]/10 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8ECE3] text-[#934620]">
            <PawPrint aria-hidden="true" className="h-6 w-6" />
          </div>
          <h2 className="font-heading text-2xl font-bold">Cadastre seu primeiro pet</h2>
          <p className="mt-2 text-sm text-[#533827]/80">Crie o RG do seu pet e acompanhe os próximos cuidados em um só lugar.</p>
          <button type="button" onClick={startNewPet} className="club-button club-button-primary mt-5">
            <Plus aria-hidden="true" className="h-4 w-4" />
            Cadastrar meu primeiro pet
          </button>
        </section>
      ) : !isEditing && activePet ? (
        <div className="space-y-4">
          <SectionTabs
            idPrefix="pet"
            ariaLabel="Seções do RG Pet"
            tabs={sectionTabs}
            activeId={activeSection}
            onChange={changeSection}
          />

          <div
            role="tabpanel"
            id="pet-panel-rg"
            aria-labelledby="pet-tab-rg"
            hidden={activeSection !== "rg"}
            className="space-y-4"
          >
          {(onCreateReminder || onViewHealth) && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#533827]/10 bg-white p-4">
              <div className="flex min-w-0 items-start gap-3">
                <CalendarClock aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#934620]" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading font-bold">Próximo cuidado</h2>
                    {nextCareChip && (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${nextCareChip.tone}`}>
                        {nextCareChip.label}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#533827]/80">
                    {care?.petId !== activePet.id
                      ? "Consultando a agenda…"
                      : care.reminder
                        ? `${care.reminder.title} · ${formatBirthDate(care.reminder.nextDueDate)}`
                        : care.unavailable
                          ? "A agenda está indisponível no momento."
                          : "Nenhum cuidado agendado."}
                  </p>
                </div>
              </div>
              {(care?.petId === activePet.id && (care.reminder || care.unavailable) && onViewHealth) ? (
                <button type="button" className="club-button club-button-secondary" onClick={() => onViewHealth(activePet.id)}>
                  Ver agenda
                </button>
              ) : (newPetId === activePet.id || care?.petId === activePet.id) && onCreateReminder && (
                <button type="button" className="club-button club-button-primary" onClick={() => onCreateReminder(activePet.id)}>
                  Criar lembrete
                </button>
              )}
            </section>
          )}
          {/* Official Pet ID Card (captured by html2canvas-pro) */}
          <div
            ref={cardRef}
            className="rg-print-area rounded-2xl overflow-hidden border-2 border-[#C86432] bg-[#FAF7F2] shadow-card"
            style={{ backgroundColor: "#FAF7F2", color: "#533827" }}
          >
            {/* Card Header */}
            <div
              className="px-4 py-3 flex items-center justify-between"
              style={{ backgroundColor: "#C86432", color: "#FFFFFF" }}
            >
              <div className="flex items-center gap-2.5">
                <img
                  src="/icons/icon-192x192.png"
                  alt="Logo Ateliê Nó Pet"
                  className="h-9 w-9 rounded-full object-cover border border-white/80 bg-[#FAF7F2]"
                />
                <div>
                  <p className="font-heading text-sm font-bold leading-tight tracking-wide uppercase">
                    Identidade Digital Pet
                  </p>
                  <p className="text-[11px] opacity-90">
                    Clube Nó Pet • Ateliê Nó Pet
                  </p>
                </div>
              </div>
              <div
                className="rounded-lg px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase"
                style={{ backgroundColor: "#8C9A76", color: "#FFFFFF" }}
              >
                Nº {formatPetId(activePet.id)}
              </div>
            </div>

            {/* Dashed Craft Border Strip */}
            <div
              className="h-1.5 w-full"
              style={{
                background:
                  "repeating-linear-gradient(90deg, #DF8A58 0px, #DF8A58 10px, #FAF7F2 10px, #FAF7F2 16px)",
              }}
            />

            {/* Card Body */}
            <div className="p-4 space-y-4">
              {activePet.lostMode && (
                <div className="rounded-xl border-2 p-3" style={{ backgroundColor: "#F8ECE3", borderColor: "#C86432" }}>
                  <p className="text-[11px] font-extrabold uppercase tracking-widest" style={{ color: "#934620" }}>
                    ⚠️ Pet perdido
                  </p>
                  {activePet.lostMessage && (
                    <p className="mt-1 text-xs font-semibold">{activePet.lostMessage}</p>
                  )}
                  {activePet.lastSeenAt && (
                    <p className="mt-1 text-[11px]" style={{ color: "#7A5944" }}>
                      Último local: {activePet.lastSeenAt}
                    </p>
                  )}
                </div>
              )}
              <div className="flex gap-4 items-center">
                <div
                  className="h-24 w-24 rounded-2xl shrink-0 overflow-hidden flex items-center justify-center border-2"
                  style={{
                    borderColor: "#DF8A58",
                    backgroundColor: "#FFFFFF",
                  }}
                >
                  {activePet.photoUrl ? (
                    <img
                      src={activePet.photoUrl}
                      alt={activePet.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <PawPrint
                      className="h-10 w-10"
                      style={{ color: "#DF8A58" }}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                      style={{
                        backgroundColor: "#8C9A76",
                        color: "#FFFFFF",
                      }}
                    >
                      {activePet.species}
                    </span>
                  </div>
                  <h2
                    className="font-heading text-2xl font-bold leading-tight truncate"
                    style={{ color: "#533827" }}
                  >
                    {activePet.name}
                  </h2>
                  <p
                    className="text-xs font-medium"
                    style={{ color: "#533827" }}
                  >
                    Raça: {activePet.breed || "SRD / Sem raça definida"}
                  </p>
                  <p className="text-[11px]" style={{ color: "#7A5944" }}>
                    Tutor(a): <strong style={{ color: "#533827" }}>{activePrimaryTutor?.name || tutorName}</strong>
                    {activeTutors.length > 1 && (
                      <span> · +{activeTutors.length - 1} tutor{activeTutors.length > 2 ? "es" : ""}</span>
                    )}
                  </p>
                </div>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div
                  className="rounded-xl p-2.5 border"
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E8DDD2",
                  }}
                >
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "#C86432" }}
                  >
                    Nascimento
                  </p>
                  <p className="text-xs font-semibold mt-0.5">
                    {formatBirthDate(activePet.birthDate)}
                  </p>
                </div>

                <div
                  className="rounded-xl p-2.5 border"
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E8DDD2",
                  }}
                >
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "#C86432" }}
                  >
                    Peso Atual
                  </p>
                  <p className="text-xs font-semibold mt-0.5">
                    {activePet.weight || "Não informado"}
                  </p>
                </div>

                <div
                  className="rounded-xl p-2.5 border col-span-2"
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E8DDD2",
                  }}
                >
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "#C86432" }}
                  >
                    Telefone de Emergência
                  </p>
                  <p className="text-xs font-semibold mt-0.5">
                    {activePrimaryTutor?.phone || "Não informado"}
                  </p>
                </div>

                {activeTutors.length > 1 && (
                  <div
                    className="rounded-xl p-2.5 border col-span-2"
                    style={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E8DDD2",
                    }}
                  >
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: "#8C9A76" }}
                    >
                      Outros tutores
                    </p>
                    <p className="text-xs mt-0.5">
                      {activeTutors.filter((tutor) => !tutor.isPrimary).map((tutor) => tutor.name).join(" · ")}
                    </p>
                  </div>
                )}

                {activePet.notes && (
                  <div
                    className="rounded-xl p-2.5 border col-span-2"
                    style={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E8DDD2",
                    }}
                  >
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: "#8C9A76" }}
                    >
                      Observações & Cuidados
                    </p>
                    <p className="text-xs mt-0.5 leading-relaxed">
                      {activePet.notes}
                    </p>
                  </div>
                )}
              </div>

              {qrImage && (
                <div className="flex items-center gap-3 rounded-xl border bg-white p-2" style={{ borderColor: "#E8DDD2" }}>
                  <img src={qrImage} alt="QR Code da página de identificação do pet" width={112} height={112} className="h-28 w-28 shrink-0" />
                  <p className="text-xs font-semibold">Encontrou este pet? Escaneie o QR Code.</p>
                </div>
              )}

              {/* Footer stamp */}
              <div
                className="pt-2 border-t flex items-center justify-between text-[10px]"
                style={{ borderColor: "#E8DDD2", color: "#7A5944" }}
              >
                <span>Documento afetivo de identificação • Uso em passeios e viagens</span>
                <span className="font-bold" style={{ color: "#C86432" }}>
                  @atelienopet
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloading || Boolean(recoveryToken && !qrImage)}
              className="club-button club-button-primary"
            >
              <Download className="h-4 w-4" />
              {downloading ? "Gerando PNG..." : "Baixar RG em PNG"}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="club-button club-button-secondary"
            >
              <Printer className="h-4 w-4 text-[#C86432]" />
              Imprimir / PDF
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="club-button club-button-secondary"
            >
              <Share2 className="h-4 w-4 text-[#C86432]" />
              Compartilhar
            </button>

            <button
              type="button"
              onClick={() => startEditPet(activePet)}
              className="club-button club-button-secondary"
            >
              <Edit3 className="h-4 w-4 text-[#C86432]" />
              Editar Dados
            </button>
          </div>
          {recoveryToken && !qrImage && (
            <p role={qrError ? "alert" : "status"} className="text-sm">
              {qrError ? "Não foi possível gerar o QR Code. Reabra o RG Pet e tente novamente." : "Gerando o QR Code do RG…"}
            </p>
          )}
          </div>

          <div
            role="tabpanel"
            id="pet-panel-emergencia"
            aria-labelledby="pet-tab-emergencia"
            hidden={activeSection !== "emergencia"}
          >
            <PetEmergencyCard key={`emergency-${activePet.id}`} pet={activePet} onPetSaved={onPetSaved} />
          </div>

          <div
            role="tabpanel"
            id="pet-panel-vacinas"
            aria-labelledby="pet-tab-vacinas"
            hidden={activeSection !== "vacinas"}
          >
            <PetVaccinations key={`vaccines-${activePet.id}`} pet={activePet} onPetSaved={onPetSaved} />
          </div>

          <div
            role="tabpanel"
            id="pet-panel-peso"
            aria-labelledby="pet-tab-peso"
            hidden={activeSection !== "peso"}
          >
            <PetWeights key={`weights-${activePet.id}`} pet={activePet} onPetSaved={onPetSaved} />
          </div>

          <div
            role="tabpanel"
            id="pet-panel-identificacao"
            aria-labelledby="pet-tab-identificacao"
            hidden={activeSection !== "identificacao"}
            className="space-y-4"
          >
            <section className="rounded-2xl border border-[#533827]/10 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-heading font-bold">Tutores e contatos</h2>
                  <p className="mt-1 text-xs text-[#533827]/70">
                    Quem pode ser acionado em caso de necessidade.
                  </p>
                </div>
                <button
                  type="button"
                  className="club-button club-button-secondary"
                  onClick={() => startEditPet(activePet)}
                >
                  <Edit3 aria-hidden="true" className="h-4 w-4" />
                  Editar
                </button>
              </div>
              <ul className="mt-3 space-y-2">
                {activeTutors.map((tutor) => (
                  <li key={tutor.id} className="rounded-xl bg-[#FAF7F2] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{tutor.name}</span>
                      <span className="rounded-full border border-[#C86432]/20 bg-white px-2 py-0.5 text-[10px] font-bold text-[#934620]">
                        {tutor.role}
                      </span>
                      {tutor.isPrimary && (
                        <span className="rounded-full bg-[#8C9A76]/15 px-2 py-0.5 text-[10px] font-bold text-[#4d6840]">
                          Principal
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#533827]/80">
                      {tutor.phone ? (
                        <a href={`tel:${tutor.phone}`} className="inline-flex items-center gap-1 font-semibold text-[#934620]">
                          <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                          {tutor.phone}
                        </a>
                      ) : (
                        <span>Telefone não informado</span>
                      )}
                      {tutor.email && (
                        <a href={`mailto:${tutor.email}`} className="inline-flex items-center gap-1 break-all">
                          <Mail aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                          {tutor.email}
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
            <PetRecoverySettings key={activePet.id} pet={activePet} publicUrl={currentQr?.url} onPetSaved={onPetSaved} />
            <LostPetSettings key={`lost-${activePet.id}`} pet={activePet} onPetSaved={onPetSaved} />
            {[
              activePet.cep, activePet.addressStreet, activePet.addressNumber, activePet.addressComplement,
              activePet.addressNeighborhood, activePet.addressCity, activePet.addressState,
            ].some(Boolean) && (
              <section className="rounded-2xl border border-[#533827]/10 bg-white p-4">
                <h2 className="font-heading font-bold">Endereço onde o pet mora</h2>
                <p className="mt-1 break-words text-sm text-[#533827]/80">
                  {[activePet.addressStreet, activePet.addressNumber, activePet.addressComplement].filter(Boolean).join(", ")}
                </p>
                <p className="break-words text-sm text-[#533827]/80">
                  {[
                    activePet.addressNeighborhood,
                    [activePet.addressCity, activePet.addressState].filter(Boolean).join(" – "),
                    activePet.cep && `CEP ${formatCep(activePet.cep)}`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </section>
            )}
          </div>

          <div
            role="tabpanel"
            id="pet-panel-localizacoes"
            aria-labelledby="pet-tab-localizacoes"
            hidden={activeSection !== "localizacoes"}
          >
            <PetSightings key={`sightings-${activePet.id}`} pet={activePet} onPetSaved={onPetSaved} />
          </div>
        </div>
      ) : (
        /* Pet Create / Edit Form */
        <form
          onSubmit={handleSavePet}
          onChange={() => setFormDirty(true)}
          noValidate
          className="rounded-2xl bg-white p-5 shadow-card border border-[#533827]/10 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#533827]">
                {editingPetId ? "Editar RG do Pet" : "Cadastrar Novo Pet"}
              </h2>
              <p className="text-xs text-[#533827]/70">
                Nome e espécie são suficientes para criar o RG.
              </p>
            </div>
            {(pets.length > 0 || !editingPetId) && (
              <button
                type="button"
                onClick={closeEditor}
                disabled={saving || photoLoading}
                className="club-icon-button"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          <div>
            <label htmlFor="pet-name" className="block text-xs font-semibold text-[#533827] mb-1">
              Nome do Pet *
            </label>
            <input
              id="pet-name"
              autoFocus
              type="text"
              required
              value={name}
              {...fieldProps("name")}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldError("name");
              }}
              placeholder="Ex.: Thor, Mia..."
              className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden"
            />
            {fieldError("name")}
          </div>

          {/* Species */}
          <fieldset {...fieldProps("species")}>
            <legend className="block text-xs font-semibold text-[#533827] mb-1.5">
              Espécie
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {(["Cão", "Gato"] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={species === sp}
                  onClick={() => {
                    setSpecies(sp);
                    setFormDirty(true);
                    clearFieldError("species");
                  }}
                  className={`min-h-11 rounded-xl px-3 text-sm font-semibold border transition-all flex items-center justify-center gap-2 ${
                    species === sp
                      ? "bg-[#C86432]/10 border-[#C86432] text-[#C86432]"
                      : "bg-[#FAF7F2]/60 border-[#533827]/15 text-[#533827]"
                  }`}
                >
                  <span>{sp === "Cão" ? "🐶" : "🐱"}</span>
                  {sp}
                </button>
              ))}
            </div>
            {fieldError("species")}
          </fieldset>

          <details ref={detailsRef} open={editingPetId ? true : undefined} className="rounded-xl border border-[#533827]/15 px-4">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Foto e detalhes <span className="font-normal text-[#533827]/75">(opcionais)</span></summary>
            <div className="space-y-4 pb-4">
              {/* Photo Picker */}
              <div className="flex items-center gap-4">
                <label className="relative h-20 w-20 rounded-2xl border-2 border-dashed border-[#DF8A58] bg-[#FAF7F2] flex items-center justify-center overflow-hidden cursor-pointer shrink-0 hover:bg-[#DF8A58]/10 focus-within:ring-2 focus-within:ring-[#934620] transition-colors">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Prévia da foto do pet"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera className="h-7 w-7 text-[#C86432]" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    aria-label="Foto do pet"
                    {...fieldProps("photoUrl")}
                    disabled={photoLoading || saving}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <div className="text-xs text-[#533827]/75 space-y-1">
                  <p className="font-semibold text-[#533827]">Foto do pet</p>
                  <p>Escolha uma imagem da galeria.</p>
                  {photoLoading && <p role="status">Carregando foto…</p>}
                  {photoError && <p role="alert" className="text-[#934620]">{photoError}</p>}
                  {fieldError("photoUrl")}
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUrl("");
                        setFormDirty(true);
                        clearFieldError("photoUrl");
                      }}
                      disabled={photoLoading || saving}
                      className="min-h-11 text-[#934620] font-semibold underline"
                    >
                      Remover foto
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="pet-breed" className="block text-xs font-semibold text-[#533827] mb-1">
                    Raça
                  </label>
                  <input
                    type="text"
                    id="pet-breed"
                    value={breed}
                    {...fieldProps("breed")}
                    onChange={(e) => {
                      setBreed(e.target.value);
                      clearFieldError("breed");
                    }}
                    placeholder="Ex.: SRD, Golden, Siamês"
                    className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden"
                  />
                  {fieldError("breed")}
                </div>

                <div>
                  <label htmlFor="pet-birth-date" className="flex items-center gap-1 text-xs font-semibold text-[#533827] mb-1">
                    <Calendar className="h-3.5 w-3.5 text-[#C86432]" />
                    Data de Nascimento
                  </label>
                  <input
                    type="date"
                    id="pet-birth-date"
                    value={birthDate}
                    {...fieldProps("birthDate")}
                    onChange={(e) => {
                      setBirthDate(e.target.value);
                      clearFieldError("birthDate");
                    }}
                    className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden"
                  />
                  {fieldError("birthDate")}
                </div>

                <div>
                  <label htmlFor="pet-weight" className="flex items-center gap-1 text-xs font-semibold text-[#533827] mb-1">
                    <Scale className="h-3.5 w-3.5 text-[#C86432]" />
                    Peso
                  </label>
                  <input
                    type="text"
                    id="pet-weight"
                    value={weight}
                    {...fieldProps("weight")}
                    onChange={(e) => {
                      setWeight(e.target.value);
                      clearFieldError("weight");
                    }}
                    placeholder="Ex.: 8,5 kg"
                    className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden"
                  />
                  {fieldError("weight")}
                </div>
              </div>

              <div>
                <label htmlFor="pet-notes" className="flex items-center gap-1 text-xs font-semibold text-[#533827] mb-1">
                  <FileText className="h-3.5 w-3.5 text-[#C86432]" />
                  Observações (alergias, temperamento, microchip)
                </label>
                <textarea
                  rows={2}
                  id="pet-notes"
                  value={notes}
                  {...fieldProps("notes")}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    clearFieldError("notes");
                  }}
                  placeholder="Ex.: Alérgico a frango; dócil com crianças."
                  className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden resize-none"
                />
                {fieldError("notes")}
              </div>
            </div>
          </details>

          <PetTutorsFields tutors={tutors} onChange={setTutors} disabled={saving || photoLoading} />

          <PetAddressFields
            key={editingPetId ?? "new"}
            address={address}
            onChange={setAddress}
            errors={fieldErrors}
            onClearError={clearFieldError}
          />


          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving || photoLoading}
              className="club-button club-button-primary flex-1"
            >
              {saving ? "Salvando..." : "Salvar RG do Pet"}
            </button>

            {editingPetId && activePet && (
              <button
                type="button"
                onClick={() => handleDeletePet(activePet)}
                className="club-icon-button text-[#934620]"
                aria-label="Excluir pet"
                disabled={saving || photoLoading}
              >
                <Trash2 className="h-5 w-5" />
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
