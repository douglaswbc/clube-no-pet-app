"use client";
import { useState, type FormEvent } from "react";
import { BellRing } from "lucide-react";
import { notify } from "@/lib/toast";
import { formatTime, input, panel, requestJson } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";

interface PushSettings {
  vapidPublicKey: string;
  vapidSubject: string;
  publicKeySource: "panel" | "env" | "missing";
  subjectSource: "panel" | "env" | "default";
  effectiveSubject: string;
  privateKeyConfigured: boolean;
  updatedAt: string | null;
  updatedBy: string;
}

const publicKeySourceLabels: Record<PushSettings["publicKeySource"], string> = {
  panel: "Gerenciada pelo painel",
  env: "Vinda do ambiente",
  missing: "Não configurada",
};

const subjectSourceLabels: Record<PushSettings["subjectSource"], string> = {
  panel: "Gerenciado pelo painel",
  env: "Vindo do ambiente",
  default: "Usando o contato padrão",
};

export default function WebPushSettingsCard({ canWrite }: { canWrite: boolean }) {
  const query = useAdminQuery<PushSettings>("/api/admin/integrations/push");
  const [values, setValues] = useState<{ vapidPublicKey: string; vapidSubject: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const current = values ?? {
    vapidPublicKey: query.data?.vapidPublicKey ?? "",
    vapidSubject: query.data?.vapidSubject ?? "",
  };

  function update(field: "vapidPublicKey" | "vapidSubject", value: string) {
    setValues({ ...current, [field]: value });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await requestJson<PushSettings>("/api/admin/integrations/push", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vapidPublicKey: current.vapidPublicKey.trim(), vapidSubject: current.vapidSubject.trim() }),
      });
      query.setData(result);
      setValues(null);
      notify.success("Configuração de Web Push salva.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível salvar a configuração de Web Push.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={`${panel} space-y-4`}>
      <div>
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
          <BellRing aria-hidden="true" className="h-5 w-5 text-[#934620]" />
          Web Push · chave pública e assunto
        </h2>
        <p className="mt-1 text-sm">
          A chave pública identifica o servidor perante o navegador e o assunto é o contato do remetente. A chave
          privada permanece exclusivamente no ambiente do servidor (<code>VAPID_PRIVATE_KEY</code>) e não é editável
          aqui.
        </p>
      </div>

      <QueryStatus {...query} />

      <form className="space-y-3" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="push-vapid-public" className="mb-1 block text-xs font-semibold text-[#533827]">
              Chave pública VAPID
            </label>
            <input
              id="push-vapid-public"
              type="text"
              className={`${input} w-full`}
              value={current.vapidPublicKey}
              placeholder="BEl62iUYgUivxIkv69yViEuiBIa..."
              onChange={(event) => update("vapidPublicKey", event.target.value)}
            />
            <p className="mt-1 text-[11px] text-[#533827]/65">
              {publicKeySourceLabels[query.data?.publicKeySource ?? "missing"]}. Vazio usa{" "}
              <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>.
            </p>
          </div>
          <div>
            <label htmlFor="push-vapid-subject" className="mb-1 block text-xs font-semibold text-[#533827]">
              Assunto VAPID
            </label>
            <input
              id="push-vapid-subject"
              type="text"
              className={`${input} w-full`}
              value={current.vapidSubject}
              placeholder="mailto:contato@seudominio.com.br"
              onChange={(event) => update("vapidSubject", event.target.value)}
            />
            <p className="mt-1 text-[11px] text-[#533827]/65">
              {subjectSourceLabels[query.data?.subjectSource ?? "default"]}. Em uso:{" "}
              {query.data?.effectiveSubject ?? "mailto:contato@atelienopet.com.br"}.
            </p>
          </div>
        </div>

        <p className="text-xs text-[#533827]/75">
          {query.data?.privateKeyConfigured
            ? "Chave privada presente no ambiente do servidor."
            : "Chave privada ausente no ambiente: o envio de notificações fica indisponível até configurar VAPID_PRIVATE_KEY."}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="club-button club-button-primary" disabled={!canWrite || saving}>
            {saving ? "Salvando…" : "Salvar Web Push"}
          </button>
          {values && (
            <button
              type="button"
              className="club-button club-button-secondary"
              disabled={saving}
              onClick={() => setValues(null)}
            >
              Descartar alterações
            </button>
          )}
          {query.data?.updatedAt && (
            <p className="text-xs text-[#533827]/70">
              Última alteração em {formatTime.format(new Date(query.data.updatedAt))}
              {query.data.updatedBy ? ` por ${query.data.updatedBy}` : ""}.
            </p>
          )}
        </div>
        {!canWrite && <p className="text-sm">Sua função não tem permissão para alterar a configuração de Web Push.</p>}
      </form>
    </section>
  );
}
