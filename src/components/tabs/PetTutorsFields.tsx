"use client";

import { Plus, Star, Trash2, Users } from "lucide-react";
import {
  MAX_PET_TUTORS,
  TUTOR_ROLES,
  newTutorDraft,
  type TutorDraft,
} from "@/lib/pet-tutor";
import { MAX_BRAZILIAN_PHONE_DIGITS, phoneDigits } from "@/lib/pet-form";

interface PetTutorsFieldsProps {
  tutors: TutorDraft[];
  onChange: (tutors: TutorDraft[]) => void;
  disabled?: boolean;
}

const inputClass = "w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden";
const labelClass = "block text-xs font-semibold text-[#533827] mb-1";

export default function PetTutorsFields({ tutors, onChange, disabled }: PetTutorsFieldsProps) {
  const updateTutor = (key: string, patch: Partial<TutorDraft>) => {
    onChange(tutors.map((tutor) => (tutor.key === key ? { ...tutor, ...patch } : tutor)));
  };

  const addTutor = () => {
    if (tutors.length >= MAX_PET_TUTORS) return;
    const tutor = newTutorDraft();
    onChange([...tutors, tutor]);
    window.requestAnimationFrame(() => {
      document.getElementById(`tutor-${tutor.key}-name`)?.focus();
    });
  };

  const removeTutor = (key: string) => {
    const tutor = tutors.find((item) => item.key === key);
    if (!tutor || tutor.isPrimary) return;
    onChange(tutors.filter((item) => item.key !== key));
  };

  const makePrimary = (key: string) => {
    onChange(tutors.map((tutor) => ({ ...tutor, isPrimary: tutor.key === key })));
  };

  const updatePhone = (tutor: TutorDraft, value: string) => {
    const digits = phoneDigits(value);
    if (digits.length > MAX_BRAZILIAN_PHONE_DIGITS) return;
    updateTutor(tutor.key, { phone: digits });
  };

  return (
    <section className="rounded-xl border border-[#533827]/15 p-4" aria-labelledby="pet-tutors-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="pet-tutors-heading" className="flex items-center gap-1.5 text-sm font-semibold text-[#533827]">
            <Users aria-hidden="true" className="h-4 w-4 text-[#C86432]" />
            Tutores
          </h3>
          <p className="mt-1 text-xs text-[#533827]/70">
            Nome e telefone bastam. O tutor principal é você; adicione familiares ou cuidadores.
          </p>
        </div>
        <button
          type="button"
          onClick={addTutor}
          disabled={disabled || tutors.length >= MAX_PET_TUTORS}
          className="club-button club-button-secondary shrink-0"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Adicionar tutor
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {tutors.map((tutor, index) => {
          const phoneTooLong = tutor.phone.length > MAX_BRAZILIAN_PHONE_DIGITS;
          return (
            <div
              key={tutor.key}
              className={`rounded-xl border p-3 ${tutor.isPrimary ? "border-[#8C9A76]/50 bg-[#8C9A76]/5" : "border-[#533827]/10 bg-white"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {tutor.isPrimary ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#8C9A76]/20 px-2 py-0.5">
                      <Star aria-hidden="true" className="h-3 w-3 fill-current" />
                      Tutor principal
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5">Tutor {index + 1}</span>
                  )}
                  <span className="text-[11px] font-normal text-[#533827]/65">{tutor.role}</span>
                </span>
                <span className="flex items-center gap-1">
                  {!tutor.isPrimary && (
                    <button
                      type="button"
                      onClick={() => makePrimary(tutor.key)}
                      disabled={disabled}
                      className="min-h-9 rounded-lg px-2 text-xs font-semibold text-[#934620] hover:bg-[#F8ECE3]"
                    >
                      Tornar principal
                    </button>
                  )}
                  {!tutor.isPrimary && (
                    <button
                      type="button"
                      onClick={() => removeTutor(tutor.key)}
                      disabled={disabled}
                      className="club-icon-button h-9 w-9 text-[#934620]"
                      aria-label={`Remover tutor ${tutor.name || index + 1}`}
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  )}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`tutor-${tutor.key}-name`} className={labelClass}>
                    Nome do tutor *
                  </label>
                  <input
                    id={`tutor-${tutor.key}-name`}
                    type="text"
                    required
                    maxLength={80}
                    value={tutor.name}
                    disabled={disabled}
                    onChange={(event) => updateTutor(tutor.key, { name: event.target.value })}
                    placeholder="Ex.: Maria Silva"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor={`tutor-${tutor.key}-phone`} className={labelClass}>
                    Telefone
                  </label>
                  <input
                    id={`tutor-${tutor.key}-phone`}
                    type="tel"
                    inputMode="numeric"
                    maxLength={MAX_BRAZILIAN_PHONE_DIGITS}
                    value={tutor.phone}
                    disabled={disabled}
                    onChange={(event) => updatePhone(tutor, event.target.value)}
                    placeholder="11999999999"
                    aria-invalid={phoneTooLong}
                    className={inputClass}
                  />
                  {phoneTooLong && (
                    <p role="alert" className="mt-1 text-xs text-[#934620]">
                      Informe no máximo {MAX_BRAZILIAN_PHONE_DIGITS} dígitos.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor={`tutor-${tutor.key}-email`} className={labelClass}>
                    E-mail <span className="font-normal text-[#533827]/60">(opcional)</span>
                  </label>
                  <input
                    id={`tutor-${tutor.key}-email`}
                    type="email"
                    maxLength={254}
                    value={tutor.email}
                    disabled={disabled}
                    onChange={(event) => updateTutor(tutor.key, { email: event.target.value })}
                    placeholder="tutor@exemplo.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor={`tutor-${tutor.key}-role`} className={labelClass}>
                    Papel
                  </label>
                  <select
                    id={`tutor-${tutor.key}-role`}
                    value={tutor.role}
                    disabled={disabled}
                    onChange={(event) => updateTutor(tutor.key, { role: event.target.value as TutorDraft["role"] })}
                    className={inputClass}
                  >
                    {TUTOR_ROLES.map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-2 rounded-lg bg-[#FAF7F2]/70 p-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={tutor.shareContact}
                  disabled={disabled}
                  onChange={(event) => updateTutor(tutor.key, { shareContact: event.target.checked })}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#934620]"
                />
                <span>
                  <span className="font-semibold">Mostrar este contato na página pública do QR Code</span>
                  <span className="mt-0.5 block text-[#533827]/70">
                    O nome e o telefone aparecem para quem encontrar o pet. O e-mail nunca é exibido.
                  </span>
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </section>
  );
}
