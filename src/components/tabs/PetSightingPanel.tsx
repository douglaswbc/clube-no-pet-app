"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LocateFixed,
  MapPin,
  PencilLine,
  ShieldCheck,
} from "lucide-react";

type Phase =
  | "idle"
  | "locating"
  | "sending"
  | "success"
  | "denied"
  | "unavailable"
  | "timeout"
  | "unsupported"
  | "error";

interface SightingEvent {
  id: string;
  shareToken: string;
}

interface PetSightingPanelProps {
  token: string;
  petName: string;
  lostMode: boolean;
}

const sourceValues = new Set(["qr", "nfc", "link"]);

function createEventKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function eventStorageKey(token: string) {
  return `clube-no-pet:sighting:${token}`;
}

function currentEventKey(token: string) {
  try {
    const stored = window.sessionStorage.getItem(eventStorageKey(token));
    if (stored && /^[A-Za-z0-9_-]{8,64}$/.test(stored)) return stored;
    const created = createEventKey();
    window.sessionStorage.setItem(eventStorageKey(token), created);
    return created;
  } catch {
    return createEventKey();
  }
}

function currentSource() {
  try {
    const value = new URLSearchParams(window.location.search).get("origem")
      ?? new URLSearchParams(window.location.search).get("source");
    return value && sourceValues.has(value) ? value : "link";
  } catch {
    return "link";
  }
}

export default function PetSightingPanel({ token, petName, lostMode }: PetSightingPanelProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualNote, setManualNote] = useState("");
  const [manualError, setManualError] = useState("");

  const eventRef = useRef<SightingEvent | null>(null);
  const eventPromiseRef = useRef<Promise<SightingEvent | null> | null>(null);
  const viewStartedRef = useRef(false);

  const ensureEvent = useCallback(async (): Promise<SightingEvent | null> => {
    if (eventRef.current) return eventRef.current;
    if (eventPromiseRef.current) return eventPromiseRef.current;

    const promise = (async () => {
      const response = await fetch(`/api/public/pets/${token}/sightings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ eventKey: currentEventKey(token), source: currentSource() }),
      });
      if (response.status === 204) return null;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Não foi possível registrar este acesso.");
      }
      const sighting = data.sighting as SightingEvent | undefined;
      if (!sighting?.id || !sighting.shareToken) {
        throw new Error("Não foi possível registrar este acesso.");
      }
      eventRef.current = { id: sighting.id, shareToken: sighting.shareToken };
      return eventRef.current;
    })().finally(() => {
      eventPromiseRef.current = null;
    });

    eventPromiseRef.current = promise;
    return promise;
  }, [token]);

  // Registra a abertura apenas para pessoas e apenas quando a página está visível.
  // Isso evita falsos avistamentos de crawlers, pré-visualizações e prefetch.
  useEffect(() => {
    let cancelled = false;

    async function registerView() {
      if (cancelled || viewStartedRef.current) return;
      if (typeof navigator === "undefined" || navigator.webdriver) return;
      const prerendering = (document as Document & { prerendering?: boolean }).prerendering;
      if (document.visibilityState !== "visible" || prerendering) return;

      viewStartedRef.current = true;
      try {
        await ensureEvent();
      } catch {
        // O registro é complementar: nunca bloqueia o acesso às informações do pet.
        viewStartedRef.current = false;
      }
    }

    void registerView();
    const onVisibilityChange = () => void registerView();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [ensureEvent]);

  const sendLocation = useCallback(async (payload: { latitude?: number; longitude?: number; accuracy?: number; locationNote?: string }) => {
    setPhase("sending");
    setErrorMessage("");
    try {
      const event = await ensureEvent();
      if (!event) throw new Error("Não foi possível registrar este acesso. Recarregue a página e tente novamente.");

      const response = await fetch(`/api/public/pets/${token}/sightings/${event.id}/location`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ ...payload, shareToken: event.shareToken }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        // 409 indica que este mesmo acesso já tem uma localização registrada.
        if (response.status === 409) {
          setPhase("success");
          return;
        }
        throw new Error(typeof data.error === "string" ? data.error : "Não foi possível enviar a localização.");
      }
      setPhase("success");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Falha de conexão ao enviar a localização. Confira sua internet e tente novamente."
      );
      setPhase("error");
    }
  }, [ensureEvent, token]);

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setPhase("unsupported");
      return;
    }
    setErrorMessage("");
    setPhase("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void sendLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          ...(Number.isFinite(position.coords.accuracy) ? { accuracy: position.coords.accuracy } : {}),
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) setPhase("denied");
        else if (error.code === error.TIMEOUT) setPhase("timeout");
        else setPhase("unavailable");
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }
    );
  }, [sendLocation]);

  function submitManual(event: React.FormEvent) {
    event.preventDefault();
    const note = manualNote.trim();
    if (note.length < 3) {
      setManualError("Descreva o local com pelo menos 3 caracteres.");
      return;
    }
    setManualError("");
    void sendLocation({ locationNote: note.slice(0, 300) });
  }

  const busy = phase === "locating" || phase === "sending";
  const canRetry = phase === "denied" || phase === "unavailable" || phase === "timeout" || phase === "unsupported" || phase === "error";

  return (
    <section
      aria-labelledby="found-pet-location"
      className={`mt-6 rounded-3xl border p-5 ${
        lostMode
          ? "border-2 border-[#C86432] bg-[#F8ECE3]"
          : "border-[#533827]/15 bg-white"
      }`}
    >
      <h2 id="found-pet-location" className="flex items-center gap-2 font-heading text-xl font-bold">
        <LocateFixed aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Encontrou este pet?
      </h2>
      <p className="mt-2 text-sm text-[#533827]/85">
        Ajude este pet a voltar para casa. Compartilhe sua localização atual para que o tutor saiba onde ele foi encontrado.
      </p>
      {lostMode && (
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-white/70 p-3 text-sm font-semibold text-[#934620]">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {petName} está perdido. Sua localização pode ajudar o tutor agora.
        </p>
      )}

      <p className="mt-3 flex items-start gap-2 rounded-xl bg-[#FAF7F2] p-3 text-xs text-[#533827]/80">
        <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#4d6840]" />
        Ao enviar, você compartilha apenas sua localização atual com os tutores autorizados de {petName}.
        Não pedimos nome, telefone ou e-mail, e as coordenadas não aparecem nesta página pública.
      </p>

      <div role="status" aria-live="polite" className="mt-4">
        {phase === "idle" && (
          <button type="button" className="club-button club-button-primary w-full" onClick={requestLocation}>
            <MapPin aria-hidden="true" className="h-4 w-4" />
            Enviar minha localização ao tutor
          </button>
        )}

        {phase === "locating" && (
          <div className="flex items-center gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm font-semibold">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#934620]" />
            Aguardando autorização e obtendo sua localização…
          </div>
        )}

        {phase === "sending" && (
          <div className="flex items-center gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm font-semibold">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#934620]" />
            Enviando localização ao tutor…
          </div>
        )}

        {phase === "success" && (
          <div className="rounded-2xl border border-[#8C9A76]/40 bg-[#F3F5EE] p-4">
            <p className="flex items-center gap-2 font-heading font-bold text-[#3F4A32]">
              <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
              Localização enviada com sucesso!
            </p>
            <p className="mt-2 text-sm text-[#533827]/85">
              O tutor foi informado sobre a localização compartilhada. Obrigado por ajudar este pet a voltar para casa.
            </p>
          </div>
        )}

        {phase === "denied" && (
          <div role="alert" className="rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] p-4">
            <p className="font-semibold text-[#773719]">Permissão de localização negada.</p>
            <p className="mt-1 text-sm text-[#533827]/85">
              Não foi possível acessar sua localização. Você ainda pode entrar em contato com o tutor pelos canais disponíveis nesta página.
            </p>
          </div>
        )}

        {phase === "unavailable" && (
          <div role="alert" className="rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] p-4">
            <p className="font-semibold text-[#773719]">Localização indisponível.</p>
            <p className="mt-1 text-sm text-[#533827]/85">
              Seu aparelho não conseguiu determinar onde você está. Você pode tentar novamente ou informar um ponto de referência.
            </p>
          </div>
        )}

        {phase === "timeout" && (
          <div role="alert" className="rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] p-4">
            <p className="font-semibold text-[#773719]">Tempo limite excedido.</p>
            <p className="mt-1 text-sm text-[#533827]/85">
              O tempo para obter sua localização esgotou. Tente novamente em um local com melhor sinal ou informe um ponto de referência.
            </p>
          </div>
        )}

        {phase === "unsupported" && (
          <div role="alert" className="rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] p-4">
            <p className="font-semibold text-[#773719]">Navegador incompatível.</p>
            <p className="mt-1 text-sm text-[#533827]/85">
              Este navegador não oferece suporte ao compartilhamento de localização. Você ainda pode informar um endereço ou ponto de referência abaixo.
            </p>
          </div>
        )}

        {phase === "error" && (
          <div role="alert" className="rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] p-4">
            <p className="font-semibold text-[#773719]">Não foi possível enviar a localização.</p>
            <p className="mt-1 text-sm text-[#533827]/85">
              {errorMessage || "Falha de conexão. Confira sua internet e tente novamente."} Você ainda pode entrar em contato com o tutor pelos canais disponíveis nesta página.
            </p>
          </div>
        )}
      </div>

      {canRetry && (
        <button type="button" className="club-button club-button-primary mt-3 w-full" onClick={requestLocation}>
          <LocateFixed aria-hidden="true" className="h-4 w-4" />
          Tentar novamente
        </button>
      )}

      {phase !== "success" && (
        <div className="mt-3">
          <button
            type="button"
            className="min-h-11 text-sm font-semibold text-[#934620] underline"
            aria-expanded={manualOpen}
            aria-controls="found-pet-manual-location"
            onClick={() => setManualOpen((open) => !open)}
          >
            <PencilLine aria-hidden="true" className="mr-1 inline h-4 w-4" />
            Prefiro informar um endereço ou ponto de referência
          </button>

          {manualOpen && (
            <form id="found-pet-manual-location" className="mt-3 space-y-2" onSubmit={submitManual} noValidate>
              <label htmlFor="found-pet-location-note" className="block text-sm font-semibold">
                Onde você encontrou {petName}?
              </label>
              <textarea
                id="found-pet-location-note"
                rows={2}
                maxLength={300}
                value={manualNote}
                onChange={(event) => {
                  setManualNote(event.target.value);
                  setManualError("");
                }}
                placeholder="Ex.: Praça da Sé, perto da fonte, em São Paulo"
                aria-invalid={Boolean(manualError)}
                aria-describedby={manualError ? "found-pet-location-note-error" : undefined}
                className="w-full rounded-xl border border-[#533827]/20 bg-white px-3 py-2 text-sm"
              />
              {manualError && (
                <p id="found-pet-location-note-error" role="alert" className="text-sm text-[#934620]">
                  {manualError}
                </p>
              )}
              <button type="submit" className="club-button club-button-secondary w-full" disabled={busy}>
                <PencilLine aria-hidden="true" className="h-4 w-4" />
                {busy ? "Enviando…" : "Enviar ponto de referência ao tutor"}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
