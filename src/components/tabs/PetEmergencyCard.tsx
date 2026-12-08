"use client";

import { notify } from "@/lib/toast";
import { useState } from "react";
import { AlertTriangle, Edit3, HeartPulse, Phone, Save, Stethoscope } from "lucide-react";
import type { PetData } from "@/types/app";

const field = "min-h-11 w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 text-sm";
const label = "mb-1 block text-xs font-semibold text-[#533827]";

export default function PetEmergencyCard({ pet, onPetSaved }: { pet: PetData; onPetSaved: (pet: PetData) => void }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [info, setInfo] = useState({
    vetName: pet.emergencyInfo?.vetName ?? "",
    vetClinic: pet.emergencyInfo?.vetClinic ?? "",
    vetPhone: pet.emergencyInfo?.vetPhone ?? "",
    microchip: pet.emergencyInfo?.microchip ?? "",
    bloodType: pet.emergencyInfo?.bloodType ?? "",
    allergies: pet.emergencyInfo?.allergies ?? "",
    insurance: pet.emergencyInfo?.insurance ?? "",
  });

  const update = (key: keyof typeof info, value: string) => {
    setInfo((current) => ({ ...current, [key]: value }));
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/pets/${pet.id}/emergency`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(info),
      });
      const data = await res.json();
      if (!res.ok) {
        notify.error(data.error || "Não foi possível salvar a ficha de emergência.");
        return;
      }
      notify.success("Ficha de emergência salva.");
      onPetSaved({ ...pet, emergencyInfo: data.emergencyInfo });
      setEditing(false);
    } catch {
      notify.error("Erro de conexão ao salvar a ficha de emergência.");
    } finally {
      setSaving(false);
    }
  }

  const hasInfo = Object.values(info).some(Boolean);

  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="pet-emergency-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="pet-emergency-heading" className="flex items-center gap-2 font-heading font-bold">
            <HeartPulse aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Ficha de emergência
          </h2>
          <p className="mt-1 text-xs text-[#533827]/70">Veterinário, microchip, alergias e plano de saúde.</p>
        </div>
        {!editing && (
          <button type="button" className="club-button club-button-secondary" onClick={() => setEditing(true)}>
            <Edit3 aria-hidden="true" className="h-4 w-4" />
            {hasInfo ? "Editar" : "Preencher"}
          </button>
        )}
      </div>

      {!editing ? (
        hasInfo ? (
          <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              { term: "Veterinário", value: [info.vetName, info.vetClinic].filter(Boolean).join(" · ") },
              { term: "Telefone do veterinário", value: info.vetPhone },
              { term: "Microchip", value: info.microchip },
              { term: "Tipo sanguíneo", value: info.bloodType },
              { term: "Plano de saúde", value: info.insurance },
              { term: "Alergias", value: info.allergies },
            ].filter((item) => item.value).map((item) => (
              <div key={item.term} className="rounded-xl bg-[#FAF7F2] p-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-[#C86432]">{item.term}</dt>
                <dd className="mt-0.5 break-words text-sm">{item.value}</dd>
              </div>
            ))}
            {info.vetPhone && (
              <a href={`tel:${info.vetPhone}`} className="club-button club-button-primary sm:col-span-2">
                <Phone aria-hidden="true" className="h-4 w-4" />
                Ligar para o veterinário
              </a>
            )}
          </dl>
        ) : (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#FAF7F2] p-3 text-sm text-[#533827]/80">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#C86432]" />
            Preencha a ficha para ter os dados essenciais em uma emergência.
          </p>
        )
      ) : (
        <form className="mt-3 space-y-3" onSubmit={save}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="emergency-vet-name" className={label}>Veterinário</label>
              <input id="emergency-vet-name" className={field} maxLength={120} value={info.vetName}
                onChange={(event) => update("vetName", event.target.value)} placeholder="Dr(a). Nome" />
            </div>
            <div>
              <label htmlFor="emergency-vet-clinic" className={label}>Clínica</label>
              <input id="emergency-vet-clinic" className={field} maxLength={120} value={info.vetClinic}
                onChange={(event) => update("vetClinic", event.target.value)} placeholder="Clínica Vet Amiga" />
            </div>
            <div>
              <label htmlFor="emergency-vet-phone" className={label}>Telefone do veterinário</label>
              <input id="emergency-vet-phone" type="tel" className={field} maxLength={20} value={info.vetPhone}
                onChange={(event) => update("vetPhone", event.target.value)} placeholder="(11) 99999-9999" />
            </div>
            <div>
              <label htmlFor="emergency-microchip" className={label}>Microchip</label>
              <input id="emergency-microchip" className={field} maxLength={60} value={info.microchip}
                onChange={(event) => update("microchip", event.target.value)} placeholder="Número do microchip" />
            </div>
            <div>
              <label htmlFor="emergency-blood" className={label}>Tipo sanguíneo</label>
              <input id="emergency-blood" className={field} maxLength={20} value={info.bloodType}
                onChange={(event) => update("bloodType", event.target.value)} placeholder="Ex.: DEA 1.1+" />
            </div>
            <div>
              <label htmlFor="emergency-insurance" className={label}>Plano de saúde</label>
              <input id="emergency-insurance" className={field} maxLength={120} value={info.insurance}
                onChange={(event) => update("insurance", event.target.value)} placeholder="Ex.: Petlove Saúde" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="emergency-allergies" className={label}>Alergias e restrições</label>
              <textarea id="emergency-allergies" rows={2} className={`${field} resize-none py-2`} maxLength={500}
                value={info.allergies} onChange={(event) => update("allergies", event.target.value)}
                placeholder="Ex.: Alérgico a frango e dipirona." />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="club-button club-button-primary flex-1" disabled={saving}>
              <Save aria-hidden="true" className="h-4 w-4" />
              {saving ? "Salvando…" : "Salvar ficha"}
            </button>
            <button type="button" className="club-button club-button-secondary" disabled={saving} onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
