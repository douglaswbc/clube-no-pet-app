"use client";

import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useRef, useState } from "react";
import { Paperclip, Plus, Syringe, Trash2 } from "lucide-react";
import type { PetData, VaccinationData } from "@/types/app";

const field = "min-h-11 w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 text-sm";
const label = "mb-1 block text-xs font-semibold text-[#533827]";

function formatDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value || "—";
}

export default function PetVaccinations({ pet, onPetSaved }: { pet: PetData; onPetSaved: (pet: PetData) => void }) {
  const [items, setItems] = useState<VaccinationData[]>(pet.vaccinations ?? []);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string>();
  const [attachment, setAttachment] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ name: "", date: "", nextDueDate: "", vetName: "", notes: "" });

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      notify.error("Informe o nome da vacina.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/pets/${pet.id}/vaccinations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify.error(data.error || "Não foi possível salvar a vacina.");
        return;
      }

      let vaccination: VaccinationData = data.vaccination;
      if (attachment) {
        const body = new FormData();
        body.append("file", attachment);
        const uploadRes = await fetch(`/api/pets/${pet.id}/vaccinations/${vaccination.id}/attachment`, {
          method: "POST",
          body,
        });
        const uploadData = await uploadRes.json();
        if (uploadRes.ok) {
          vaccination = uploadData.vaccination;
        } else {
          notify.error(uploadData.error || "Vacina salva, mas o anexo não foi enviado.");
        }
      }

      const next = [vaccination, ...items];
      setItems(next);
      onPetSaved({ ...pet, vaccinations: next });
      setForm({ name: "", date: "", nextDueDate: "", vetName: "", notes: "" });
      setAttachment(null);
      if (fileInput.current) fileInput.current.value = "";
      setShowForm(false);
      notify.success("Vacina registrada.");
    } catch {
      notify.error("Erro de conexão ao salvar a vacina.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: VaccinationData) {
    if (
      !(await confirmAction({
        title: "Excluir vacina?",
        description: `A vacina “${item.name}” será removida do histórico.`,
        confirmLabel: "Excluir",
        tone: "danger",
      }))
    ) return;
    setPendingId(item.id);
    try {
      const res = await fetch(`/api/pets/${pet.id}/vaccinations/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      const next = items.filter(({ id }) => id !== item.id);
      setItems(next);
      onPetSaved({ ...pet, vaccinations: next });
      notify.success("Vacina removida.");
    } catch {
      notify.error("Não foi possível remover a vacina.");
    } finally {
      setPendingId(undefined);
    }
  }

  async function removeAttachment(item: VaccinationData) {
    setPendingId(item.id);
    try {
      const res = await fetch(`/api/pets/${pet.id}/vaccinations/${item.id}/attachment`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const next = items.map((current) =>
        current.id === item.id ? data.vaccination : current
      );
      setItems(next);
      onPetSaved({ ...pet, vaccinations: next });
      notify.success("Anexo removido.");
    } catch {
      notify.error("Não foi possível remover o anexo.");
    } finally {
      setPendingId(undefined);
    }
  }

  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="pet-vaccines-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="pet-vaccines-heading" className="flex items-center gap-2 font-heading font-bold">
            <Syringe aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Carteira de vacinas
          </h2>
          <p className="mt-1 text-xs text-[#533827]/70">Histórico e próximas doses.</p>
        </div>
        {!showForm && (
          <button type="button" className="club-button club-button-secondary" onClick={() => setShowForm(true)}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Adicionar
          </button>
        )}
      </div>

      {showForm && (
        <form className="mt-3 space-y-3 rounded-xl bg-[#FAF7F2] p-3" onSubmit={add}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="vaccine-name" className={label}>Vacina *</label>
              <input id="vaccine-name" className={field} maxLength={120} value={form.name}
                onChange={(event) => update("name", event.target.value)} placeholder="Ex.: V10, Antirrábica" />
            </div>
            <div>
              <label htmlFor="vaccine-date" className={label}>Data aplicada</label>
              <input id="vaccine-date" type="date" className={field} value={form.date}
                onChange={(event) => update("date", event.target.value)} />
            </div>
            <div>
              <label htmlFor="vaccine-next" className={label}>Próxima dose</label>
              <input id="vaccine-next" type="date" className={field} value={form.nextDueDate}
                onChange={(event) => update("nextDueDate", event.target.value)} />
            </div>
            <div>
              <label htmlFor="vaccine-vet" className={label}>Veterinário</label>
              <input id="vaccine-vet" className={field} maxLength={120} value={form.vetName}
                onChange={(event) => update("vetName", event.target.value)} placeholder="Dr(a). Nome" />
            </div>
            <div>
              <label htmlFor="vaccine-notes" className={label}>Observações</label>
              <input id="vaccine-notes" className={field} maxLength={500} value={form.notes}
                onChange={(event) => update("notes", event.target.value)} placeholder="Lote, reforço…" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="vaccine-attachment" className={label}>
                Anexo <span className="font-normal text-[#533827]/60">(opcional, até 5 MB)</span>
              </label>
              <input
                id="vaccine-attachment"
                ref={fileInput}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(event) => setAttachment(event.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-[#533827]/15 bg-white px-3 py-2.5 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#F8ECE3] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#934620]"
              />
              <p className="mt-1 text-xs text-[#533827]/65">PDF, JPG, PNG ou WebP.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="club-button club-button-primary flex-1" disabled={saving}>
              {saving ? "Salvando…" : "Salvar vacina"}
            </button>
            <button type="button" className="club-button club-button-secondary" disabled={saving} onClick={() => {
              setShowForm(false);
              setAttachment(null);
              if (fileInput.current) fileInput.current.value = "";
            }}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <p className="mt-3 rounded-xl bg-[#FAF7F2] p-3 text-sm text-[#533827]/75">Nenhuma vacina registrada ainda.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2 rounded-xl border border-[#533827]/10 p-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold">{item.name}</p>
                <p className="mt-0.5 text-xs text-[#533827]/75">
                  Aplicada: {formatDate(item.date)}
                  {item.nextDueDate && ` · Próxima: ${formatDate(item.nextDueDate)}`}
                </p>
                {(item.vetName || item.notes) && (
                  <p className="mt-0.5 break-words text-xs text-[#533827]/65">
                    {[item.vetName, item.notes].filter(Boolean).join(" · ")}
                  </p>
                )}
                {item.attachmentPath && (
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                    <a
                      href={`/api/pets/${pet.id}/vaccinations/${item.id}/attachment`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#934620] underline"
                    >
                      <Paperclip aria-hidden="true" className="h-3.5 w-3.5" />
                      Ver anexo
                    </a>
                    <button
                      type="button"
                      className="font-semibold text-[#934620] underline disabled:opacity-60"
                      disabled={pendingId === item.id}
                      onClick={() => void removeAttachment(item)}
                    >
                      Remover anexo
                    </button>
                  </p>
                )}
              </div>
              <button type="button" className="club-icon-button h-9 w-9 text-[#934620]" disabled={pendingId === item.id}
                onClick={() => void remove(item)} aria-label={`Excluir vacina ${item.name}`}>
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
