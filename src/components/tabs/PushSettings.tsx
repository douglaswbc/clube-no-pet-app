"use client";

import { notify } from "@/lib/toast";
import { useState } from "react";
import {
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Info,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import {
  decodeVapidPublicKey,
  getDevicePushSubscription,
  isIOSDevice,
  isRunningStandalone,
  pushSupported,
} from "@/lib/push-client";
import type { PushState, PushStatusResult } from "@/lib/use-push-status";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const statusCopy: Record<
  PushState,
  { label: string; description: string; tone: string }
> = {
  checking: {
    label: "Verificando",
    description: "Conferindo a inscrição deste dispositivo…",
    tone: "border-[#533827]/15 bg-[#FAF7F2] text-[#533827]/75",
  },
  unsupported: {
    label: "Indisponível",
    description: "Este navegador não oferece suporte a notificações neste endereço.",
    tone: "border-[#533827]/15 bg-[#FAF7F2] text-[#533827]/75",
  },
  blocked: {
    label: "Bloqueada",
    description: "As notificações estão bloqueadas para este site no navegador.",
    tone: "border-[#C86432]/35 bg-[#C86432]/10 text-[#934620]",
  },
  inactive: {
    label: "Desativada",
    description: "Ative para receber os avisos dos lembretes neste dispositivo.",
    tone: "border-[#DF8A58]/40 bg-[#DF8A58]/10 text-[#934620]",
  },
  active: {
    label: "Ativa",
    description: "Você receberá os avisos dos lembretes neste dispositivo.",
    tone: "border-[#8C9A76]/40 bg-[#8C9A76]/15 text-[#4d6840]",
  },
  unknown: {
    label: "Não verificada",
    description: "Não foi possível confirmar a inscrição deste dispositivo agora.",
    tone: "border-[#533827]/15 bg-[#FAF7F2] text-[#533827]/75",
  },
};

export default function PushSettings({ pushStatus }: { pushStatus: PushStatusResult }) {
  const { status, deviceCount, refresh, setStatus } = pushStatus;
  const [pending, setPending] = useState<"enable" | "test" | "disable" | "refresh">();
  const [lastTestAt, setLastTestAt] = useState<Date | null>(null);

  async function changePush(action: "enable" | "test" | "disable") {
    setPending(action);
    try {
      if (!pushSupported()) throw new Error("Este navegador não oferece suporte a notificações neste endereço.");

      if (action === "enable") {
        if (!publicKey) throw new Error("As notificações ainda não foram configuradas no servidor.");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          if (permission === "denied") setStatus("blocked");
          return;
        }

        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const key = decodeVapidPublicKey(publicKey);
        let subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const previousKey = subscription.options.applicationServerKey;
          const previousBytes = previousKey ? new Uint8Array(previousKey) : null;
          if (!previousBytes || previousBytes.length !== key.length || !key.every((byte, i) => byte === previousBytes[i])) {
            await subscription.unsubscribe();
            subscription = null;
          }
        }
        subscription ??= await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key as BufferSource,
        });
        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(subscription.toJSON()),
        });
        if (!res.ok) throw new Error("Não foi possível salvar a inscrição deste dispositivo. Tente novamente.");
        setStatus("active");
        await refresh();
        notify.success("Lembretes ativados. Envie um teste para conferir.");
        return;
      }

      const subscription = await getDevicePushSubscription();
      if (!subscription) throw new Error("Ative os lembretes neste dispositivo primeiro.");
      const endpoint = action === "test" ? "/api/push/test" : "/api/push/subscribe";
      const res = await fetch(endpoint, {
        method: action === "test" ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível atualizar as notificações.");
      }

      if (action === "disable") {
        setStatus("inactive");
        setLastTestAt(null);
        await subscription.unsubscribe().catch(() => {});
        await refresh();
        notify.success("Lembretes desativados neste dispositivo.");
      } else {
        setLastTestAt(new Date());
        notify.success("Teste enviado. Confira a central de notificações deste dispositivo.");
      }
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Não foi possível atualizar as notificações.");
    } finally {
      setPending(undefined);
    }
  }

  async function handleRefresh() {
    setPending("refresh");
    await refresh();
    setPending(undefined);
  }

  const copy = statusCopy[status];
  const canEnable = status === "inactive" || status === "unknown";
  const iosNeedsInstall = status === "unsupported" && isIOSDevice() && !isRunningStandalone();

  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-card" aria-labelledby="push-heading">
      <div className="flex items-start gap-3">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            status === "active"
              ? "bg-[#8C9A76]/15 text-[#4d6840]"
              : status === "blocked" || status === "inactive"
                ? "bg-[#F8ECE3] text-[#934620]"
                : "bg-[#FAF7F2] text-[#533827]/70"
          }`}
        >
          {status === "active" ? (
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
          ) : status === "blocked" ? (
            <BellOff aria-hidden="true" className="h-5 w-5" />
          ) : (
            <BellRing aria-hidden="true" className="h-5 w-5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="push-heading" tabIndex={-1} className="scroll-mt-[calc(6rem+env(safe-area-inset-top))] font-heading font-bold">
              Notificações de saúde
            </h2>
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${copy.tone}`}
            >
              {status === "active" && <CheckCircle2 aria-hidden="true" className="h-3 w-3" />}
              {copy.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#533827]/80">{copy.description}</p>
          {status === "active" && deviceCount > 1 && (
            <p className="mt-1 text-xs text-[#533827]/70">
              Avisos ativos em {deviceCount} dispositivos desta conta.
            </p>
          )}
          {status === "active" && lastTestAt && (
            <p className="mt-1 text-xs text-[#533827]/70">
              Último teste enviado às{" "}
              {lastTestAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.
            </p>
          )}
        </div>
      </div>

      {status === "blocked" && (
        <div className="mt-3 rounded-xl border border-[#C86432]/20 bg-[#F8ECE3]/60 p-3 text-xs text-[#533827]/85">
          <p className="font-semibold text-[#533827]">Como desbloquear</p>
          <ol className="mt-1 list-decimal space-y-1 pl-4">
            <li>Abra as permissões do site nas configurações do navegador.</li>
            <li>Permita notificações para este endereço.</li>
            <li>Volte ao app e toque em “Verificar novamente”.</li>
          </ol>
        </div>
      )}

      {status === "unsupported" && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#FAF7F2] p-3 text-xs text-[#533827]/85">
          {iosNeedsInstall ? (
            <>
              <Smartphone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#C86432]" />
              <p>
                No iPhone ou iPad, adicione o app à <strong>Tela de Início</strong> e abra pelo ícone.
                As notificações push funcionam apenas no app instalado.
              </p>
            </>
          ) : (
            <>
              <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#C86432]" />
              <p>Use Chrome, Edge ou Safari atualizado, em HTTPS ou no localhost.</p>
            </>
          )}
        </div>
      )}

      {canEnable && !publicKey && (
        <p className="mt-3 rounded-xl bg-[#FAF7F2] p-3 text-xs text-[#533827]/85">
          As notificações ainda não foram configuradas no servidor. Peça ao administrador para
          configurar as chaves VAPID.
        </p>
      )}

      {(status === "active" || (canEnable && publicKey) || status === "blocked" || status === "unknown") && (
        <div className="mt-4 flex flex-wrap gap-2">
          {status === "active" ? (
            <>
              <button
                type="button"
                className="club-button club-button-primary"
                disabled={Boolean(pending)}
                onClick={() => void changePush("test")}
              >
                <Send aria-hidden="true" className="h-4 w-4" />
                {pending === "test" ? "Enviando…" : "Enviar teste"}
              </button>
              <button
                type="button"
                className="club-button club-button-secondary"
                disabled={Boolean(pending)}
                onClick={() => void changePush("disable")}
              >
                {pending === "disable" ? "Desativando…" : "Desativar"}
              </button>
            </>
          ) : (
            <>
              {canEnable && publicKey && (
                <button
                  type="button"
                  className="club-button club-button-primary"
                  disabled={Boolean(pending)}
                  onClick={() => void changePush("enable")}
                >
                  {pending === "enable" ? "Ativando…" : "Ativar lembretes"}
                </button>
              )}
              {(status === "blocked" || status === "unknown") && (
                <button
                  type="button"
                  className="club-button club-button-secondary"
                  disabled={Boolean(pending)}
                  onClick={() => void handleRefresh()}
                >
                  <RefreshCw aria-hidden="true" className="h-4 w-4" />
                  {pending === "refresh" ? "Verificando…" : "Verificar novamente"}
                </button>
              )}
            </>
          )}
        </div>
      )}

      <details className="group mt-4 rounded-xl border border-[#533827]/10 bg-[#FAF7F2]/60">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 text-xs font-semibold text-[#533827] [&::-webkit-details-marker]:hidden">
          <Info aria-hidden="true" className="h-4 w-4 text-[#934620]" />
          Como os avisos funcionam
          <ChevronDown aria-hidden="true" className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <ul className="space-y-1.5 px-4 pb-3.5 text-xs text-[#533827]/80">
          <li>• Você recebe <strong>um aviso por ocorrência</strong> de cada lembrete.</li>
          <li>• O app verifica a agenda no fuso de São Paulo e envia os avisos pendentes.</li>
          <li>• No iPhone, é preciso instalar o app na Tela de Início.</li>
          <li>• A ativação vale só para este dispositivo; repita nos outros que quiser avisar.</li>
        </ul>
      </details>
    </section>
  );
}
