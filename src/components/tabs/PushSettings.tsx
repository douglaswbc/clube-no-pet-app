"use client";

import { notify } from "@/lib/toast";
import { useEffect, useState } from "react";
import { BellRing, Send } from "lucide-react";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function supportsPush() {
  return window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
}

function decodePublicKey(key: string) {
  const padded = key.padEnd(Math.ceil(key.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}

async function getDeviceSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

type PushState = "checking" | "unsupported" | "blocked" | "inactive" | "active" | "unknown";

const statusText: Record<PushState, string> = {
  checking: "Verificando este dispositivo…",
  unsupported: "Notificações indisponíveis neste navegador",
  blocked: "Bloqueadas pelo navegador",
  inactive: "Desativadas neste dispositivo",
  active: "Ativas neste dispositivo",
  unknown: "Não foi possível verificar este dispositivo",
};

export default function PushSettings() {
  const [status, setStatus] = useState<PushState>("checking");
  const [pending, setPending] = useState<"enable" | "test" | "disable">();

  useEffect(() => {
    if (pending) return;
    let current = true;
    let request: AbortController | undefined;

    async function refreshStatus() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const update = (state: PushState) => {
        if (current && !controller.signal.aborted) setStatus(state);
      };

      if (!supportsPush()) {
        update("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        update("blocked");
        return;
      }

      try {
        const subscription = await getDeviceSubscription();
        if (!subscription || Notification.permission !== "granted") {
          update("inactive");
          return;
        }
        const res = await fetch("/api/push/subscribe", {
          cache: "no-store",
          headers: { "x-push-endpoint": subscription.endpoint },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Falha ao consultar a inscrição");
        const { subscribed } = await res.json();
        update(subscribed ? "active" : "inactive");
      } catch {
        update("unknown");
      }
    }

    void refreshStatus();
    window.addEventListener("focus", refreshStatus);
    return () => {
      current = false;
      request?.abort();
      window.removeEventListener("focus", refreshStatus);
    };
  }, [pending]);

  async function changePush(action: "enable" | "test" | "disable") {
    setPending(action);
    try {
      if (!supportsPush()) throw new Error("Este navegador não oferece suporte a notificações neste endereço.");

      if (action === "enable") {
        if (!publicKey) throw new Error("As notificações ainda não foram configuradas no servidor.");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          if (permission === "denied") setStatus("blocked");
          return;
        }

        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const key = decodePublicKey(publicKey);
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
        notify.success("Lembretes ativados. Envie um teste para conferir.");
        return;
      }

      const subscription = await getDeviceSubscription();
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
        notify.success("Lembretes desativados neste dispositivo.");
        await subscription.unsubscribe().catch(() => {});
      } else {
        notify.success("Teste enviado. Confira a central de notificações deste dispositivo.");
      }
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Não foi possível atualizar as notificações.");
    } finally {
      setPending(undefined);
    }
  }

  const canEnable = status === "inactive" || status === "unknown";

  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-card" aria-labelledby="push-heading">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]">
          <BellRing aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <h2 id="push-heading" tabIndex={-1} className="scroll-mt-[calc(6rem+env(safe-area-inset-top))] font-heading font-bold">Notificações de saúde</h2>
          <p role="status" className="text-sm text-[#533827]/80">{statusText[status]}</p>
        </div>
      </div>
      {status === "blocked" && (
        <p className="mt-3 text-sm">Permita notificações nas configurações deste site no navegador e volte para cá.</p>
      )}
      {status === "unsupported" && (
        <p className="mt-3 text-sm">Use um navegador compatível em HTTPS ou no localhost. No iPhone, adicione o app à Tela de Início e abra-o pelo ícone.</p>
      )}
      {canEnable && !publicKey && <p className="mt-3 text-sm">As notificações ainda não foram configuradas no servidor.</p>}
      {((canEnable && publicKey) || status === "active") && (
        <div className="mt-4 flex flex-wrap gap-2">
          {status === "active" ? (
            <>
              <button type="button" className="club-button club-button-primary" disabled={Boolean(pending)} onClick={() => void changePush("test")}>
                <Send aria-hidden="true" className="h-4 w-4" />
                {pending === "test" ? "Enviando…" : "Enviar teste"}
              </button>
              <button type="button" className="club-button club-button-secondary" disabled={Boolean(pending)} onClick={() => void changePush("disable")}>
                {pending === "disable" ? "Desativando…" : "Desativar"}
              </button>
            </>
          ) : (
            <button type="button" className="club-button club-button-primary" disabled={Boolean(pending)} onClick={() => void changePush("enable")}>
              {pending === "enable" ? "Ativando…" : "Ativar Lembretes"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
