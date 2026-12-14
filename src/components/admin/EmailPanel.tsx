"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, Mail, RotateCcw, Save, Send } from "lucide-react";
import { confirmAction } from "@/components/ConfirmDialog";
import { renderEmailTemplate } from "@/lib/email-templates";
import { notify } from "@/lib/toast";
import { useBrowserOrigin } from "@/lib/use-browser-origin";

import { input, panel, requestJson } from "./shared";

interface TemplateItem {
  key: string;
  name: string;
  category: string;
  kind: string;
  variables: string[];
  defaultSubject: string;
  defaultBody: string;
  subject: string;
  body: string;
  active: boolean;
  customized: boolean;
  updatedAt: string | null;
  updatedBy: string;
}

const sampleVariables: Record<string, string> = {
  nome: "Ana",
  email: "ana@exemplo.com.br",
  data: "12/12/2026",
  detalhe: "Mensagem de exemplo para conferir o modelo.",
  pet: "Nina",
  plano: "Proteção Plus",
  codigo: "123456",
  validade: "15 minutos",
};

export default function EmailPanel() {
  const [items, setItems] = useState<TemplateItem[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState("");
  const origin = useBrowserOrigin();
  const previewVariables = useMemo(
    () => ({ ...sampleVariables, link: (origin || "https://seu-dominio") + "/app" }),
    [origin]
  );

  const selected = items.find((item) => item.key === selectedKey);

  function selectItem(item: TemplateItem) {
    setSelectedKey(item.key);
    setSubject(item.subject);
    setBody(item.body);
    setActive(item.active);
    setShowPreview(false);
  }

  useEffect(() => {
    let activeRequest = true;
    (async () => {
      try {
        const data = await requestJson<{ items: TemplateItem[] }>("/api/admin/email-templates", { cache: "no-store" });
        if (!activeRequest) return;
        setItems(data.items ?? []);
        if (data.items?.length) selectItem(data.items[0]);
      } catch (failure) {
        if (activeRequest) setError(failure instanceof Error ? failure.message : "Não foi possível carregar os modelos.");
      } finally {
        if (activeRequest) setLoading(false);
      }
    })();
    return () => { activeRequest = false; };
    // O carregamento inicial é único; a seleção é controlada pelo usuário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const preview = useMemo(
    () => ({
      subject: renderEmailTemplate(subject, previewVariables),
      body: renderEmailTemplate(body, previewVariables),
    }),
    [subject, body]
  );

  async function save() {
    if (!selected) return;
    setBusy("save");
    try {
      await requestJson("/api/admin/email-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: selected.key, subject, body, active }),
      });
      notify.success("Modelo salvo.");
      const data = await requestJson<{ items: TemplateItem[] }>("/api/admin/email-templates", { cache: "no-store" });
      setItems(data.items ?? []);
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível salvar o modelo.");
    } finally {
      setBusy("");
    }
  }

  async function reset() {
    if (!selected) return;
    const confirmed = await confirmAction({
      title: "Restaurar modelo padrão?",
      description: `O conteúdo personalizado de “${selected.name}” será substituído pelo padrão do sistema.`,
      confirmLabel: "Restaurar",
      tone: "danger",
    });
    if (!confirmed) return;
    setBusy("reset");
    try {
      await requestJson("/api/admin/email-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: selected.key, reset: true }),
      });
      const data = await requestJson<{ items: TemplateItem[] }>("/api/admin/email-templates", { cache: "no-store" });
      setItems(data.items ?? []);
      const refreshed = data.items?.find((item) => item.key === selected.key);
      if (refreshed) selectItem(refreshed);
      notify.success("Modelo restaurado para o padrão.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível restaurar o modelo.");
    } finally {
      setBusy("");
    }
  }

  async function sendTest() {
    if (!selected) return;
    setBusy("test");
    try {
      const result = await requestJson<{ to: string }>("/api/admin/email-templates/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: selected.key }),
      });
      notify.success(`Modelo de teste enviado para ${result.to}.`);
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível enviar o teste.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className={panel} aria-labelledby="admin-email-heading">
      <h2 id="admin-email-heading" className="flex items-center gap-2 font-heading text-xl font-bold">
        <Mail aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Modelos de e-mail
      </h2>
      <p className="mt-1 text-sm text-[#533827]/80">
        Edite o assunto e o corpo em texto simples. Só as variáveis listadas são aceitas; nenhum HTML ou código é
        executado. Desmarcar <strong>Personalização ativa</strong> mantém o envio com o conteúdo padrão do código.
        Os segredos do Resend continuam apenas no ambiente do servidor.
      </p>

      {loading && <p role="status" className="mt-3 text-sm">Carregando modelos…</p>}
      {error && <p role="alert" className="mt-3 text-sm text-[#934620]">{error}</p>}

      {items.length > 0 && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[240px_1fr]">
          <nav aria-label="Modelos de e-mail" className="max-h-[520px] space-y-1 overflow-y-auto">
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`w-full rounded-xl px-3 py-2 text-left text-sm ${item.key === selectedKey ? "bg-[#F8ECE3] font-semibold text-[#934620]" : "hover:bg-[#FAF7F2]"}`}
                onClick={() => selectItem(item)}
              >
                {item.name}
                <span className="block text-xs font-normal text-[#533827]/65">
                  {item.kind === "promotional" ? "Promocional" : item.kind === "essential" ? "Essencial" : "Transacional"}
                  {item.customized ? " · personalizado" : ""}
                  {!item.active ? " · inativo" : ""}
                </span>
              </button>
            ))}
          </nav>

          {selected && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-lg font-bold">{selected.name}</h3>
                  <p className="text-xs text-[#533827]/65">
                    Variáveis disponíveis: {selected.variables.map((variable) => `{{${variable}}}`).join(", ")}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#934620]"
                    checked={active}
                    onChange={(event) => setActive(event.target.checked)}
                  />
                  Personalização ativa
                </label>
              </div>

              <label className="grid gap-1 text-sm font-semibold">
                Assunto
                <input className={input} value={subject} maxLength={200} onChange={(event) => setSubject(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Corpo
                <textarea
                  className={`${input} min-h-56 py-2 font-mono text-xs`}
                  value={body}
                  maxLength={20000}
                  onChange={(event) => setBody(event.target.value)}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button type="button" className="club-button club-button-primary" disabled={Boolean(busy)} onClick={() => void save()}>
                  <Save aria-hidden="true" className="h-4 w-4" />
                  {busy === "save" ? "Salvando…" : "Salvar modelo"}
                </button>
                <button type="button" className="club-button club-button-secondary" disabled={Boolean(busy)} onClick={() => setShowPreview((current) => !current)}>
                  <Eye aria-hidden="true" className="h-4 w-4" />
                  {showPreview ? "Ocultar pré-visualização" : "Pré-visualizar"}
                </button>
                <button type="button" className="club-button club-button-secondary" disabled={Boolean(busy)} onClick={() => void sendTest()}>
                  <Send aria-hidden="true" className="h-4 w-4" />
                  {busy === "test" ? "Enviando…" : "Enviar teste"}
                </button>
                {selected.customized && (
                  <button type="button" className="club-button club-button-secondary" disabled={Boolean(busy)} onClick={() => void reset()}>
                    <RotateCcw aria-hidden="true" className="h-4 w-4" />
                    {busy === "reset" ? "Restaurando…" : "Restaurar padrão"}
                  </button>
                )}
              </div>

              {showPreview && (
                <div className="rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/70 p-4 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#533827]/65">Pré-visualização</p>
                  <p className="mt-2 font-semibold">{preview.subject}</p>
                  <p className="mt-2 whitespace-pre-line">{preview.body}</p>
                </div>
              )}

              <p className="text-xs text-[#533827]/65">
                O envio de teste usa dados fictícios de exemplo e vai para o seu e-mail administrativo. Histórico e
                falhas ficam na aba Notificações, filtrando por canal E-mail.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
