"use client";
import { useMemo, useState } from "react";
import { confirmAction } from "@/components/ConfirmDialog";
import { formatTime, input, panel, requestJson } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";

interface CredentialStatus {
  key: string;
  group: string;
  label: string;
  secret: boolean;
  boolean: boolean;
  help: string;
  configured: boolean;
  booleanValue: boolean | null;
  source: "panel" | "env" | "missing";
  updatedAt: string | null;
  updatedBy: string;
}

const sourceLabels: Record<CredentialStatus["source"], string> = {
  panel: "Gerenciado pelo painel",
  env: "Vindo do ambiente",
  missing: "Não configurado",
};

export default function IntegrationCredentialsCard({ canWrite, group }: { canWrite: boolean; group?: string }) {
  const query = useAdminQuery<{ credentials: CredentialStatus[] }>("/api/admin/integrations/credentials");
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const groups = useMemo(() => {
    const map = new Map<string, CredentialStatus[]>();
    for (const credential of query.data?.credentials ?? []) {
      map.set(credential.group, [...(map.get(credential.group) ?? []), credential]);
    }
    return [...map.entries()].filter(([name]) => !group || name === group);
  }, [query.data, group]);

  async function submit(updates: Record<string, string>) {
    if (Object.keys(updates).length === 0) {
      setMessage("Nada para salvar.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await requestJson<{ credentials: CredentialStatus[] }>(
        "/api/admin/integrations/credentials",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: updates }),
        },
      );
      query.setData(result);
      setValues({});
      setMessage("Credenciais salvas.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    await submit(Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "")));
  }

  async function remove(key: string) {
    if (!(await confirmAction({
      title: "Remover esta credencial do painel?",
      description: "A integração volta a usar a variável de ambiente, se existir.",
      confirmLabel: "Remover",
      tone: "danger",
    }))) return;
    await submit({ [key]: "" });
  }

  return (
    <section className={`${panel} space-y-4`}>
      <div>
        <h2 className="font-heading text-xl font-bold">Credenciais {group ? `· ${group}` : "das integrações"}</h2>
        <p className="mt-1 text-sm">
          Os valores são cifrados no banco e nunca são exibidos novamente. Deixe o campo vazio para manter o valor
          atual. Para voltar a usar a variável de ambiente, use “Remover do painel”.
        </p>
      </div>
      <QueryStatus {...query} />
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
      {groups.map(([group, credentials]) => (
        <fieldset key={group} className="space-y-3 rounded-xl border border-[#533827]/10 p-3">
          <legend className="px-1 font-heading text-lg font-bold">{group}</legend>
          {credentials.map((credential) => (
            <div key={credential.key} className="grid gap-1">
              <label className="text-sm font-semibold" htmlFor={`credential-${credential.key}`}>
                {credential.label}
              </label>
              {credential.boolean ? (
                <select
                  id={`credential-${credential.key}`}
                  className={input}
                  value={values[credential.key] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [credential.key]: event.target.value }))}
                >
                  <option value="">Manter atual ({credential.booleanValue === null ? "não definido" : credential.booleanValue ? "habilitado" : "desabilitado"})</option>
                  <option value="true">Habilitado</option>
                  <option value="false">Desabilitado</option>
                </select>
              ) : (
                <input
                  id={`credential-${credential.key}`}
                  className={input}
                  type={credential.secret ? "password" : "text"}
                  autoComplete="off"
                  placeholder={credential.configured ? "Configurado (preencha para substituir)" : "Não configurado"}
                  value={values[credential.key] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [credential.key]: event.target.value }))}
                />
              )}
              <p className="text-xs text-[#533827]/75">{credential.help}</p>
              <p className="flex flex-wrap items-center gap-2 text-xs">
                <span>
                  {sourceLabels[credential.source]}
                  {credential.updatedAt && ` · ${formatTime.format(new Date(credential.updatedAt))}`}
                  {credential.updatedBy && ` · por ${credential.updatedBy}`}
                </span>
                {canWrite && credential.source === "panel" && (
                  <button type="button" className="underline" onClick={() => void remove(credential.key)}>
                    Remover do painel
                  </button>
                )}
              </p>
            </div>
          ))}
        </fieldset>
      ))}
      <button
        type="button"
        className="club-button club-button-primary"
        disabled={!canWrite || saving}
        onClick={() => void save()}
      >
        {saving ? "Salvando…" : "Salvar credenciais"}
      </button>
      {!canWrite && <p className="text-sm">Sua função não tem permissão para alterar credenciais.</p>}
    </section>
  );
}
