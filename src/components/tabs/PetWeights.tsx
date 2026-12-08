"use client";

import { notify } from "@/lib/toast";
import { useState } from "react";
import { Plus, Scale, Trash2 } from "lucide-react";
import type { PetData, WeightEntryData } from "@/types/app";

const field = "min-h-11 w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 text-sm";
const label = "mb-1 block text-xs font-semibold text-[#533827]";

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function formatDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

export default function PetWeights({ pet, onPetSaved }: { pet: PetData; onPetSaved: (pet: PetData) => void }) {
  const [items, setItems] = useState<WeightEntryData[]>(pet.weights ?? []);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string>();
  const [form, setForm] = useState({ date: today(), weightKg: "", note: "" });

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const weight = Number(form.weightKg.replace(",", "."));
    if (!form.date || !Number.isFinite(weight) || weight <= 0) {
      notify.error("Informe a data e um peso válido em kg.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/pets/${pet.id}/weights`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: form.date, weightKg: weight, note: form.note }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify.error(data.error || "Não foi possível salvar o peso.");
        return;
      }
      const next = [...items, data.weightEntry].sort((a, b) => a.date.localeCompare(b.date));
      setItems(next);
      onPetSaved({ ...pet, weights: next });
      setForm({ date: today(), weightKg: "", note: "" });
      setShowForm(false);
      notify.success("Peso registrado.");
    } catch {
      notify.error("Erro de conexão ao salvar o peso.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: WeightEntryData) {
    setPendingId(item.id);
    try {
      const res = await fetch(`/api/pets/${pet.id}/weights/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      const next = items.filter(({ id }) => id !== item.id);
      setItems(next);
      onPetSaved({ ...pet, weights: next });
      notify.success("Registro removido.");
    } catch {
      notify.error("Não foi possível remover o registro.");
    } finally {
      setPendingId(undefined);
    }
  }

  const latest = items[items.length - 1];
  const first = items[0];
  const variation = latest && first && items.length > 1 ? latest.weightKg - first.weightKg : 0;
  const chartItems = items.slice(-12);

  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="pet-weights-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="pet-weights-heading" className="flex items-center gap-2 font-heading font-bold">
            <Scale aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Evolução de peso
          </h2>
          <p className="mt-1 text-xs text-[#533827]/70">
            {latest ? `Peso atual: ${latest.weightKg.toLocaleString("pt-BR")} kg` : "Registre o peso para acompanhar a evolução."}
          </p>
        </div>
        {!showForm && (
          <button type="button" className="club-button club-button-secondary" onClick={() => setShowForm(true)}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Registrar
          </button>
        )}
      </div>

      {showForm && (
        <form className="mt-3 space-y-3 rounded-xl bg-[#FAF7F2] p-3" onSubmit={add}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="weight-date" className={label}>Data *</label>
              <input id="weight-date" type="date" className={field} value={form.date}
                onChange={(event) => update("date", event.target.value)} />
            </div>
            <div>
              <label htmlFor="weight-value" className={label}>Peso (kg) *</label>
              <input id="weight-value" type="text" inputMode="decimal" className={field} value={form.weightKg}
                onChange={(event) => update("weightKg", event.target.value)} placeholder="Ex.: 8,5" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="weight-note" className={label}>Observação</label>
              <input id="weight-note" className={field} maxLength={200} value={form.note}
                onChange={(event) => update("note", event.target.value)} placeholder="Ex.: Pós-consulta" />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="club-button club-button-primary flex-1" disabled={saving}>
              {saving ? "Salvando…" : "Salvar peso"}
            </button>
            <button type="button" className="club-button club-button-secondary" disabled={saving} onClick={() => setShowForm(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {chartItems.length > 1 && (
        <WeightChart items={chartItems} />
      )}

      {items.length > 0 && (
        <>
          <p className="mt-2 text-xs text-[#533827]/75">
            {items.length > 1
              ? `Variação desde o primeiro registro: ${variation > 0 ? "+" : ""}${variation.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`
              : "Primeiro registro de peso."}
          </p>
          <ul className="mt-3 space-y-2">
            {[...items].reverse().map((item) => (
              <li key={item.id} className="flex items-center gap-2 rounded-xl border border-[#533827]/10 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{item.weightKg.toLocaleString("pt-BR")} kg</p>
                  <p className="text-xs text-[#533827]/75">
                    {formatDate(item.date)}
                    {item.note && ` · ${item.note}`}
                  </p>
                </div>
                <button type="button" className="club-icon-button h-9 w-9 text-[#934620]" disabled={pendingId === item.id}
                  onClick={() => void remove(item)} aria-label={`Excluir peso de ${formatDate(item.date)}`}>
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function WeightChart({ items }: { items: WeightEntryData[] }) {
  const width = 320;
  const height = 120;
  const padding = 12;
  const values = items.map((item) => item.weightKg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.1, max - min);
  const points = items.map((item, index) => {
    const x = padding + (index / Math.max(1, items.length - 1)) * (width - padding * 2);
    const y = height - padding - ((item.weightKg - min) / span) * (height - padding * 2);
    return { x, y, item };
  });
  const path = points.map((point) => `${point.x},${point.y}`).join(" ");

  return (
    <figure className="mt-3 rounded-xl bg-[#FAF7F2] p-2">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Gráfico de evolução do peso" className="h-32 w-full">
        <polyline points={path} fill="none" stroke="#C86432" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point) => (
          <circle key={point.item.id} cx={point.x} cy={point.y} r="3.5" fill="#8C9A76" />
        ))}
      </svg>
      <figcaption className="mt-1 flex justify-between text-[10px] text-[#533827]/70">
        <span>{formatDate(items[0].date)}</span>
        <span>{formatDate(items[items.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}
