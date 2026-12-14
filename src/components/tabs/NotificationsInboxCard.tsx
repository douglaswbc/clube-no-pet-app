"use client";

import { useEffect, useState } from "react";
import { BellRing, CheckCheck } from "lucide-react";
import { notify } from "@/lib/toast";

interface InboxItem {
  id: string;
  category: string;
  kind: string;
  title: string;
  body: string;
  url: string;
  readAt: string | null;
  createdAt: string;
}

const panel = "space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

/**
 * Caixa de entrada interna do tutor. Complementa o Web Push e funciona mesmo
 * quando o navegador bloqueia notificações. Nenhum conteúdo sensível é exibido
 * aqui além do que o próprio tutor registrou.
 */
export default function NotificationsInboxCard() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/notifications", { cache: "no-store" });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || "Não foi possível carregar os avisos.");
    setItems(data.items ?? []);
    setUnread(Number(data.unread ?? 0));
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await load();
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : "Não foi possível carregar os avisos.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function markAllRead() {
    setBusy(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível atualizar os avisos.");
      setUnread(Number(data.unread ?? 0));
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      notify.success("Avisos marcados como lidos.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível atualizar os avisos.");
    } finally {
      setBusy(false);
    }
  }

  async function markRead(item: InboxItem) {
    if (item.readAt) return;
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      if (!response.ok) return;
      setUnread((current) => Math.max(0, current - 1));
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry
        )
      );
    } catch {
      // Falha silenciosa: o aviso continua disponível para leitura.
    }
  }

  return (
    <section className={panel} aria-labelledby="account-inbox-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="account-inbox-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
          <BellRing aria-hidden="true" className="h-5 w-5 text-[#934620]" />
          Avisos internos
          {unread > 0 && (
            <span className="rounded-full bg-[#934620] px-2 py-0.5 text-xs font-semibold text-white">
              {unread} {unread === 1 ? "novo" : "novos"}
            </span>
          )}
        </h3>
        {unread > 0 && (
          <button
            type="button"
            className="club-button club-button-secondary"
            disabled={busy}
            onClick={() => void markAllRead()}
          >
            <CheckCheck aria-hidden="true" className="h-4 w-4" />
            Marcar todos como lidos
          </button>
        )}
      </div>
      <p className="text-sm text-[#533827]/75">
        Avisos de saúde, assinatura, suporte e segurança ficam registrados aqui mesmo quando as notificações do
        navegador estão bloqueadas.
      </p>

      {loading && <p role="status" className="text-sm">Carregando avisos…</p>}
      {error && <p role="alert" className="text-sm text-[#934620]">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="text-sm text-[#533827]/70">Nenhum aviso por enquanto.</p>
      )}

      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className={`rounded-xl border p-3 ${item.readAt ? "border-[#533827]/10 bg-white" : "border-[#934620]/25 bg-[#F8ECE3]"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{item.title}</p>
                {item.body && <p className="mt-1 whitespace-pre-line text-sm text-[#533827]/85">{item.body}</p>}
              </div>
              <span className="shrink-0 text-xs text-[#533827]/65">
                {dateFormat.format(new Date(item.createdAt))}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              {item.url && (
                <a className="font-semibold text-[#934620] underline" href={item.url} onClick={() => void markRead(item)}>
                  Abrir
                </a>
              )}
              {!item.readAt && (
                <button type="button" className="text-xs font-semibold text-[#533827]/75 underline" onClick={() => void markRead(item)}>
                  Marcar como lido
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
