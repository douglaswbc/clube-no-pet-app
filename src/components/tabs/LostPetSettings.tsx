"use client";

import { notify } from "@/lib/toast";
import { useState } from "react";
import { AlertTriangle, MapPin, Save, Share2 } from "lucide-react";
import { petRecoveryPath } from "@/lib/pet-recovery";
import type { PetData } from "@/types/app";

const field = "min-h-11 w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 text-sm";
const label = "mb-1 block text-xs font-semibold text-[#533827]";

interface LostPetSettingsProps {
  pet: PetData;
  onPetSaved: (pet: PetData) => void;
}

export default function LostPetSettings({ pet, onPetSaved }: LostPetSettingsProps) {
  const [lostMode, setLostMode] = useState(pet.lostMode);
  const [lostSince, setLostSince] = useState(pet.lostSince);
  const [lostMessage, setLostMessage] = useState(pet.lostMessage);
  const [lastSeenAt, setLastSeenAt] = useState(pet.lastSeenAt);
  const [lastSeenNote, setLastSeenNote] = useState(pet.lastSeenNote);
  const [lastSeenMapUrl, setLastSeenMapUrl] = useState(pet.lastSeenMapUrl);
  const [saving, setSaving] = useState(false);

  const publicUrl = pet.recoveryToken
    ? new URL(petRecoveryPath(pet.recoveryToken), typeof window !== "undefined" ? window.location.origin : "https://clube.nypet.com.br").href
    : "";

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/pets/${pet.id}/lost`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lostMode, lostSince, lostMessage, lastSeenAt, lastSeenNote, lastSeenMapUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify.error(data.error || "Não foi possível salvar o modo pet perdido.");
        return;
      }
      onPetSaved({ ...pet, ...data.pet });
      setLostSince(data.pet.lostSince);
      notify.success(lostMode ? "Modo pet perdido ativado." : "Modo pet perdido desativado.");
    } catch {
      notify.error("Erro de conexão ao salvar o modo pet perdido.");
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    if (!publicUrl) {
      notify.error("Ative o QR Code na seção de identificação para gerar o link público.");
      return;
    }
    const text = lostMode
      ? `Ajude a encontrar ${pet.name}! ${[lostMessage, lastSeenAt && `Último local: ${lastSeenAt}`].filter(Boolean).join(" ")} ${publicUrl}`
      : `Página de identificação de ${pet.name}: ${publicUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Pet perdido: ${pet.name}`, text, url: publicUrl });
      } else {
        await navigator.clipboard.writeText(text);
        notify.success("Link copiado para compartilhar.");
      }
    } catch {
      // Compartilhamento cancelado pelo usuário.
    }
  }

  return (
    <section className={`rounded-2xl border p-4 ${lostMode ? "border-[#C86432]/60 bg-[#F8ECE3]" : "border-[#533827]/10 bg-white"}`}
      aria-labelledby="lost-pet-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="lost-pet-heading" className="flex items-center gap-2 font-heading font-bold">
            <AlertTriangle aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Modo pet perdido
          </h2>
          <p className="mt-1 text-xs text-[#533827]/75">
            Exibe um alerta na página pública com contatos e último local.
          </p>
        </div>
        {lostMode && (
          <span className="rounded-full bg-[#C86432] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            Ativo
          </span>
        )}
      </div>

      <form className="mt-3 space-y-3" onSubmit={save}>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
          <input type="checkbox" checked={lostMode} onChange={(event) => setLostMode(event.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]" />
          <span>
            <span className="font-semibold">Estou procurando este pet</span>
            <span className="mt-1 block text-[#533827]/80">Ative apenas enquanto o pet estiver perdido.</span>
          </span>
        </label>

        {lostMode && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="lost-since" className={label}>Perdido desde</label>
                <input id="lost-since" type="date" className={field} value={lostSince}
                  onChange={(event) => setLostSince(event.target.value)} />
              </div>
              <div>
                <label htmlFor="lost-last-seen" className={label}>Último local visto</label>
                <input id="lost-last-seen" className={field} maxLength={200} value={lastSeenAt}
                  onChange={(event) => setLastSeenAt(event.target.value)} placeholder="Ex.: Praça da Sé, São Paulo" />
              </div>
            </div>
            <div>
              <label htmlFor="lost-message" className={label}>Mensagem para quem encontrar</label>
              <textarea id="lost-message" rows={2} className={`${field} resize-none py-2`} maxLength={500} value={lostMessage}
                onChange={(event) => setLostMessage(event.target.value)}
                placeholder="Ex.: Muito medroso. Não corra atrás; ligue para o tutor." />
            </div>
            <div>
              <label htmlFor="lost-last-seen-note" className={label}>Detalhes do último avistamento</label>
              <input id="lost-last-seen-note" className={field} maxLength={500} value={lastSeenNote}
                onChange={(event) => setLastSeenNote(event.target.value)} placeholder="Ex.: Usava coleira azul" />
            </div>
            <div>
              <label htmlFor="lost-map-url" className={label}>Link do mapa (opcional)</label>
              <input id="lost-map-url" type="url" className={field} maxLength={500} value={lastSeenMapUrl}
                onChange={(event) => setLastSeenMapUrl(event.target.value)} placeholder="https://maps.google.com/..." />
            </div>
          </>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="submit" className="club-button club-button-primary" disabled={saving}>
            <Save aria-hidden="true" className="h-4 w-4" />
            {saving ? "Salvando…" : "Salvar"}
          </button>
          {pet.recoveryToken && (
            <button type="button" className="club-button club-button-secondary" onClick={() => void share()}>
              <Share2 aria-hidden="true" className="h-4 w-4" />
              Compartilhar
            </button>
          )}
          {lostMode && lastSeenMapUrl && (
            <a href={lastSeenMapUrl} target="_blank" rel="noopener noreferrer" className="club-button club-button-secondary">
              <MapPin aria-hidden="true" className="h-4 w-4" />
              Abrir mapa
            </a>
          )}
        </div>
      </form>
    </section>
  );
}
