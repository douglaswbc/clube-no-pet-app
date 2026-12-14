"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Loader2,
  MapPin,
  PencilLine,
  Save,
  Trash2,
} from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import { confirmAction } from "@/components/ConfirmDialog";
import { notify } from "@/lib/toast";
import {
  sightingMapUrl,
  sightingSourceLabels,
  sightingStatusLabels,
  type SightingStatus,
} from "@/lib/pet-sighting";
import type { PetData } from "@/types/app";

interface SightingRow {
  id: string;
  status: SightingStatus;
  source: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  locationNote: string;
  confirmedAt: string | null;
  createdAt: string;
  locationSharedAt: string | null;
  notificationSentAt: string | null;
  hasLocation: boolean;
}

interface SightingSummary {
  totalAccesses: number;
  totalShared: number;
  limitedHistory?: boolean;
  lastAccessAt: string | null;
  lastLocation: {
    id: string;
    status: SightingStatus;
    latitude: number | null;
    longitude: number | null;
    accuracy: number | null;
    locationNote: string;
    createdAt: string;
    locationSharedAt: string | null;
  } | null;
  lostMode: boolean;
  preferences: {
    notifyViews: boolean;
    notifyLocations: boolean;
    notifyLostMode: boolean;
  };
}

interface SightingResponse {
  summary: SightingSummary;
  sightings: SightingRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

interface PetSightingsProps {
  pet: PetData;
  onPetSaved: (pet: PetData) => void;
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function formatCoordinate(value: number) {
  return value.toFixed(5);
}

function statusTone(status: SightingStatus) {
  if (status === "location_shared") return "border-[#8C9A76]/40 bg-[#F3F5EE] text-[#3F4A32]";
  if (status === "manual_location") return "border-[#DF8A58]/40 bg-[#F8ECE3] text-[#934620]";
  return "border-[#533827]/15 bg-[#FAF7F2] text-[#533827]/80";
}

function StatusIcon({ status }: { status: SightingStatus }) {
  const className = "h-4 w-4 shrink-0";
  if (status === "location_shared") return <MapPin aria-hidden="true" className={className} />;
  if (status === "manual_location") return <PencilLine aria-hidden="true" className={className} />;
  return <Eye aria-hidden="true" className={className} />;
}

export default function PetSightings({ pet, onPetSaved }: PetSightingsProps) {
  const [data, setData] = useState<SightingResponse>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferences, setPreferences] = useState({
    notifyViews: pet.notifySightingViews,
    notifyLocations: pet.notifySightingLocations,
    notifyLostMode: pet.notifySightingLostMode,
  });

  const load = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/pets/${pet.id}/sightings?page=${targetPage}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as localizações.");
      const result = payload as SightingResponse;
      setData(result);
      setPreferences(result.summary.preferences);
      setPage(result.pagination.page);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar as localizações.");
    } finally {
      setLoading(false);
    }
  }, [pet.id]);

  useEffect(() => {
    void load(1);
  }, [load]);

  async function confirmAsLastSeen(sighting: SightingRow) {
    if (
      !(await confirmAction({
        title: "Usar esta localização?",
        description:
          "Ela será gravada como último local visto no RG do pet e substituirá os campos atuais.",
        confirmLabel: "Usar como último local",
      }))
    ) {
      return;
    }
    setPendingId(sighting.id);
    try {
      const response = await fetch(`/api/pets/${pet.id}/sightings/${sighting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_last_seen" }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        notify.error(payload.error || "Não foi possível confirmar o avistamento.");
        return;
      }
      onPetSaved({ ...pet, ...payload.pet });
      notify.success("Avistamento confirmado como último local visto.");
      await load(page);
    } catch {
      notify.error("Erro de conexão ao confirmar o avistamento.");
    } finally {
      setPendingId("");
    }
  }

  async function removeSighting(sighting: SightingRow) {
    if (
      !(await confirmAction({
        title: "Excluir registro de localização?",
        description: "Esta ação não pode ser desfeita.",
        confirmLabel: "Excluir",
        tone: "danger",
      }))
    ) return;
    setPendingId(sighting.id);
    try {
      const response = await fetch(`/api/pets/${pet.id}/sightings/${sighting.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        notify.error(payload.error || "Não foi possível excluir o registro.");
        return;
      }
      notify.success("Registro excluído.");
      await load(page);
    } catch {
      notify.error("Erro de conexão ao excluir o registro.");
    } finally {
      setPendingId("");
    }
  }

  async function savePreferences(event: React.FormEvent) {
    event.preventDefault();
    setSavingPreferences(true);
    try {
      const response = await fetch(`/api/pets/${pet.id}/sighting-preferences`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferences),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        notify.error(payload.error || "Não foi possível salvar as preferências.");
        return;
      }
      setPreferences(payload.preferences);
      onPetSaved({
        ...pet,
        notifySightingViews: payload.preferences.notifyViews,
        notifySightingLocations: payload.preferences.notifyLocations,
        notifySightingLostMode: payload.preferences.notifyLostMode,
      });
      notify.success("Preferências de notificação salvas.");
    } catch {
      notify.error("Erro de conexão ao salvar as preferências.");
    } finally {
      setSavingPreferences(false);
    }
  }

  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="sightings-summary">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="sightings-summary" className="flex items-center gap-2 font-heading font-bold">
              <MapPin aria-hidden="true" className="h-5 w-5 text-[#934620]" />
              Localizações
            </h2>
            <p className="mt-1 text-xs text-[#533827]/75">
              Acessos à página pública e locais compartilhados por quem encontrou o pet.
            </p>
          </div>
          {pet.lostMode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C86432] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
              <AlertTriangle aria-hidden="true" className="h-3 w-3" />
              Pet perdido
            </span>
          )}
        </div>

        {loading && !data ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-[#533827]/80" role="status">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#934620]" />
            Carregando localizações…
          </p>
        ) : error ? (
          <div className="mt-4 rounded-xl border border-[#C86432]/30 bg-[#F8ECE3] p-3">
            <p role="alert" className="text-sm">{error}</p>
            <button type="button" className="club-button club-button-secondary mt-2" onClick={() => void load(page)}>
              Tentar novamente
            </button>
          </div>
        ) : summary ? (
          <dl className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#FAF7F2] p-3">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-[#934620]">Acessos à página</dt>
              <dd className="mt-0.5 font-heading text-xl font-bold">{summary.totalAccesses}</dd>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] p-3">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-[#934620]">Localizações compartilhadas</dt>
              <dd className="mt-0.5 font-heading text-xl font-bold">{summary.totalShared}</dd>
            </div>
            <div className="col-span-2 rounded-xl bg-[#FAF7F2] p-3">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-[#934620]">Último acesso</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                <Clock aria-hidden="true" className="h-4 w-4 text-[#C86432]" />
                {formatDate(summary.lastAccessAt)}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>

      {summary && (
        <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="sightings-last-location">
          <h2 id="sightings-last-location" className="font-heading font-bold">Última localização compartilhada</h2>
          {summary.lastLocation ? (
            <div className="mt-2 space-y-1.5 text-sm">
              <p className="text-xs text-[#533827]/70">{formatDate(summary.lastLocation.locationSharedAt ?? summary.lastLocation.createdAt)}</p>
              {summary.lastLocation.latitude !== null && summary.lastLocation.longitude !== null ? (
                <>
                  <p className="font-semibold">
                    {formatCoordinate(summary.lastLocation.latitude)}, {formatCoordinate(summary.lastLocation.longitude)}
                  </p>
                  {summary.lastLocation.accuracy !== null && (
                    <p className="text-xs text-[#533827]/75">Precisão estimada: {Math.round(summary.lastLocation.accuracy)} m</p>
                  )}
                </>
              ) : (
                <p className="font-semibold">Ponto de referência: {summary.lastLocation.locationNote}</p>
              )}
              <p className="text-xs text-[#533827]/70">
                Local informado por um visitante. Não é o endereço residencial cadastrado no Identidade Digital Pet.
              </p>
              {summary.lastLocation.latitude !== null && summary.lastLocation.longitude !== null && (
                <a
                  href={sightingMapUrl(summary.lastLocation.latitude, summary.lastLocation.longitude)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="club-button club-button-secondary mt-1"
                >
                  <MapPin aria-hidden="true" className="h-4 w-4" />
                  Abrir no Google Maps
                </a>
              )}
            </div>
          ) : (
            <p className="mt-2 text-sm text-[#533827]/80">Nenhuma localização compartilhada até agora.</p>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="sightings-preferences">
        <h2 id="sightings-preferences" className="flex items-center gap-2 font-heading font-bold">
          <BellRing aria-hidden="true" className="h-5 w-5 text-[#934620]" />
          Avisos de identificação
        </h2>
        <p className="mt-1 text-xs text-[#533827]/75">
          Escolha o que deve chegar como notificação no dispositivo. Localizações compartilhadas são priorizadas.
        </p>
        <form className="mt-3 space-y-2" onSubmit={savePreferences}>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
            <input
              type="checkbox"
              checked={preferences.notifyLocations}
              onChange={(event) => setPreferences((current) => ({ ...current, notifyLocations: event.target.checked }))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
            />
            <span>
              <span className="font-semibold">Novas localizações compartilhadas</span>
              <span className="mt-0.5 block text-xs text-[#533827]/75">Avisa sempre que alguém compartilhar uma localização.</span>
            </span>
          </label>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
            <input
              type="checkbox"
              checked={preferences.notifyLostMode}
              onChange={(event) => setPreferences((current) => ({ ...current, notifyLostMode: event.target.checked }))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
            />
            <span>
              <span className="font-semibold">Avistamentos no modo pet perdido</span>
              <span className="mt-0.5 block text-xs text-[#533827]/75">Usa uma mensagem de alerta quando o pet está marcado como perdido.</span>
            </span>
          </label>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
            <input
              type="checkbox"
              checked={preferences.notifyViews}
              onChange={(event) => setPreferences((current) => ({ ...current, notifyViews: event.target.checked }))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
            />
            <span>
              <span className="font-semibold">Novos acessos à identificação</span>
              <span className="mt-0.5 block text-xs text-[#533827]/75">Opcional. Pode gerar mais avisos do que o necessário.</span>
            </span>
          </label>
          <button type="submit" className="club-button club-button-secondary" disabled={savingPreferences}>
            <Save aria-hidden="true" className="h-4 w-4" />
            {savingPreferences ? "Salvando…" : "Salvar preferências"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="sightings-history">
        <h2 id="sightings-history" className="flex items-center gap-2 font-heading font-bold">
          <History aria-hidden="true" className="h-5 w-5 text-[#934620]" />
          {summary?.limitedHistory ? "Localizações compartilhadas recentes" : "Histórico de atividades"}
        </h2>

        {loading && data ? (
          <p className="mt-3 flex items-center gap-2 text-sm" role="status">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#934620]" />
            Atualizando histórico…
          </p>
        ) : !data || data.sightings.length === 0 ? (
          <div className="mt-3 rounded-xl bg-[#FAF7F2] p-3 text-sm text-[#533827]/85">
            <p className="font-semibold">Nenhuma atividade registrada ainda.</p>
            <p className="mt-1 text-xs">
              Quando alguém abrir a página pública pelo QR Code, link ou NFC, o acesso aparece aqui. Se a pessoa
              autorizar, a localização compartilhada também será exibida com um botão para abrir no mapa.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.sightings.map((sighting) => {
              const hasCoordinates = sighting.latitude !== null && sighting.longitude !== null;
              return (
                <li key={sighting.id} className="rounded-xl border border-[#533827]/10 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusTone(sighting.status)}`}>
                      <StatusIcon status={sighting.status} />
                      {sightingStatusLabels[sighting.status]}
                    </span>
                    {sighting.confirmedAt && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#8C9A76]/15 px-2 py-0.5 text-[10px] font-bold text-[#4d6840]">
                        <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                        Confirmado como último local
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-[#533827]/70">
                    {formatDate(sighting.createdAt)} · {sightingSourceLabels[sighting.source] ?? "Link público"}
                  </p>
                  {hasCoordinates ? (
                    <div className="mt-1 text-sm">
                      <p className="font-semibold">
                        {formatCoordinate(sighting.latitude as number)}, {formatCoordinate(sighting.longitude as number)}
                      </p>
                      {sighting.accuracy !== null && (
                        <p className="text-xs text-[#533827]/75">Precisão estimada: {Math.round(sighting.accuracy)} m</p>
                      )}
                    </div>
                  ) : sighting.locationNote ? (
                    <p className="mt-1 break-words text-sm"><strong>Ponto de referência:</strong> {sighting.locationNote}</p>
                  ) : null}
                  {sighting.notificationSentAt && (
                    <p className="mt-1 text-[11px] text-[#533827]/60">Notificação enviada ao tutor.</p>
                  )}
                  {sighting.hasLocation && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {hasCoordinates && (
                        <a
                          href={sightingMapUrl(sighting.latitude as number, sighting.longitude as number)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="club-button club-button-secondary"
                        >
                          <MapPin aria-hidden="true" className="h-4 w-4" />
                          Abrir no mapa
                        </a>
                      )}
                      {!sighting.confirmedAt && (
                        <button
                          type="button"
                          className="club-button club-button-secondary"
                          onClick={() => void confirmAsLastSeen(sighting)}
                          disabled={pendingId === sighting.id}
                        >
                          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                          {pendingId === sighting.id ? "Confirmando…" : "Usar como último local visto"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="club-button club-button-secondary text-[#934620]"
                        onClick={() => void removeSighting(sighting)}
                        disabled={pendingId === sighting.id}
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                        Excluir
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {data && data.pagination.totalPages > 1 && (
          <div className="mt-3 flex justify-end">
            <PaginationControls
              page={data.pagination.page}
              totalPages={data.pagination.totalPages}
              label="Paginação do histórico de localizações"
              disabled={loading}
              onPageChange={(next) => void load(next)}
            />
          </div>
        )}
      </section>
    </div>
  );
}
