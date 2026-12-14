"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { input, formatTime, AdminUser, CodeResult, requestJson } from "./shared";

export default function InviteUserDialog({
  target,
  onClose,
  onCreated,
}: {
  target?: AdminUser;
  onClose: () => void;
  onCreated: (email: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const [invite, setInvite] = useState<CodeResult>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const url = target ? `/api/admin/users/${encodeURIComponent(target.id)}` : "/api/admin/users";
    setSaving(true);
    setError("");
    try {
      const result = await requestJson<CodeResult>(url, {
        method: "POST",
        ...(target
          ? {}
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ nome: form.get("nome"), email: form.get("email") }),
            }),
      });
      setInvite(result);
      if (!target && result.email) onCreated(result.email);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível gerar o código.");
    } finally {
      setSaving(false);
    }
  }

  async function copyCode() {
    if (!invite?.setupCode) return;
    try {
      await navigator.clipboard.writeText(invite.setupCode);
      setCopyStatus("Código copiado.");
    } catch {
      codeField.current?.focus();
      codeField.current?.select();
      setCopyStatus("Código selecionado para copiar.");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="admin-invite-heading"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <h2 id="admin-invite-heading" className="font-heading text-xl font-bold text-[#934620]">
        {target ? "Enviar acesso" : "Cadastrar sem assinatura"}
      </h2>
      {invite ? (
        <div className="mt-4 space-y-3">
          <p role="status" className="font-semibold">
            {invite.sent
              ? "Código de redefinição enviado por e-mail."
              : target
                ? "Novo código gerado."
                : "Usuário cadastrado com acesso liberado."}
          </p>
          {invite.sent ? (
            <p className="break-words text-sm">
              O titular de <strong>{invite.email}</strong> receberá um código para redefinir a senha. O código vale por
              15 minutos.
            </p>
          ) : (
            <>
              <p className="break-words text-sm">
                Entregue o código ao titular de <strong>{invite.email}</strong>. Para criar a senha, ele deve abrir
                <strong> Primeiro acesso</strong>, escolher <strong>Recebi um código do administrador</strong> e
                informar o mesmo e-mail.
              </p>
              {invite.expiresAt && (
                <p className="text-sm">Válido até {formatTime.format(new Date(invite.expiresAt))}.</p>
              )}
              <label className="block text-sm font-semibold" htmlFor="admin-invite-code">
                Código individual
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="admin-invite-code"
                  className={`${input} flex-1 font-mono`}
                  ref={codeField}
                  value={invite.setupCode ?? ""}
                  readOnly
                />
                <button type="button" className="club-button club-button-secondary" onClick={() => void copyCode()}>
                  Copiar código
                </button>
              </div>
              {copyStatus && (
                <p role="status" className="text-sm">
                  {copyStatus}
                </p>
              )}
            </>
          )}
          <div className="flex justify-end">
            <button type="button" className="club-button club-button-primary" onClick={onClose}>
              Concluir
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={issue} className="mt-4 space-y-3">
          {target ? (
            <p className="break-words text-sm">
              {target.needsPassword ? (
                <>
                  O novo código substitui o anterior para <strong>{target.email}</strong>.
                </>
              ) : (
                <>
                  Um código de redefinição será enviado para <strong>{target.email}</strong>.
                </>
              )}
            </p>
          ) : (
            <>
              <label className="block text-sm font-semibold" htmlFor="admin-invite-name">
                Nome
              </label>
              <input
                id="admin-invite-name"
                name="nome"
                className={`${input} w-full`}
                autoComplete="off"
                required
                maxLength={100}
                autoFocus
                disabled={saving}
              />
              <label className="block text-sm font-semibold" htmlFor="admin-invite-email">
                E-mail
              </label>
              <input
                id="admin-invite-email"
                name="email"
                type="email"
                className={`${input} w-full`}
                autoComplete="off"
                required
                maxLength={254}
                disabled={saving}
              />
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-[#934620]">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="club-button club-button-secondary" disabled={saving} onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="club-button club-button-primary" disabled={saving}>
              {saving ? "Salvando…" : target ? "Enviar código" : "Cadastrar usuário"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
