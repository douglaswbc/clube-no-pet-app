"use client";
import { useAdminAccess } from "./AdminAccess";
import UserGrants from "./UserGrants";

import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, MonitorSmartphone, X } from "lucide-react";

import {
  input,
  overrideLabels,
  statusLabels,
  formatDate,
  formatTime,
  AdminUser,
  UserDetail,
  CodeResult,
  requestJson,
} from "./shared";

export default function UserDetailDialog({
  user,
  onClose,
  onChanged,
}: {
  user: AdminUser;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const can = useAdminAccess();
  const dialog = useRef<HTMLDialogElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const [detail, setDetail] = useState<UserDetail>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [code, setCode] = useState<CodeResult>();
  const [codeStatus, setCodeStatus] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      try {
        const data = await requestJson<UserDetail>(`/api/admin/users/${encodeURIComponent(user.id)}`, {
          signal,
          cache: "no-store",
        });
        if (!signal?.aborted) setDetail(data);
      } catch (failure) {
        if (!signal?.aborted)
          setError(failure instanceof Error ? failure.message : "Não foi possível carregar o usuário.");
      }
    },
    [user.id],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function changeAccess(value: string) {
    if (reason.trim().length < 10) {
      notify.error("Informe uma justificativa com pelo menos 10 caracteres.");
      return;
    }
    if (
      !(await confirmAction({
        title: "Alterar acesso desta conta?",
        description: `Novo acesso: ${overrideLabels[value]}. A justificativa ficará na auditoria.`,
        confirmLabel: "Alterar acesso",
        tone: value === "blocked" ? "danger" : "default",
      }))
    )
      return;
    setBusy("access");
    try {
      await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessOverride: value, reason }),
      });
      await load();
      await onChanged();
      notify.success("Acesso atualizado.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao salvar o acesso.");
    } finally {
      setBusy("");
    }
  }

  async function revokeSessions() {
    if (reason.trim().length < 10) {
      notify.error("Informe uma justificativa com pelo menos 10 caracteres.");
      return;
    }
    if (
      !(await confirmAction({
        title: "Encerrar todas as sessões?",
        description: "Todos os dispositivos deste usuário precisarão entrar novamente.",
        confirmLabel: "Encerrar sessões",
        tone: "danger",
      }))
    )
      return;
    setBusy("sessions");
    try {
      const result = await requestJson<{ revoked: number }>(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revokeSessions", reason }),
      });
      await load();
      await onChanged();
      notify.success(`${result.revoked} sessão(ões) encerrada(s).`);
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao encerrar as sessões.");
    } finally {
      setBusy("");
    }
  }

  async function sendCode() {
    setBusy("code");
    setError("");
    setCode(undefined);
    try {
      const result = await requestJson<CodeResult>(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "POST",
      });
      setCode(result);
      await onChanged();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível enviar o código.");
    } finally {
      setBusy("");
    }
  }

  async function copyCode() {
    if (!code?.setupCode) return;
    try {
      await navigator.clipboard.writeText(code.setupCode);
      setCodeStatus("Código copiado.");
    } catch {
      codeField.current?.focus();
      codeField.current?.select();
      setCodeStatus("Código selecionado para copiar.");
    }
  }

  const membership = detail?.user.membership ?? user.membership;
  const access = detail?.user.accessOverride ?? user.accessOverride;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="user-detail-heading"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="user-detail-heading" className="break-words font-heading text-xl font-bold text-[#934620]">
            {user.nome}
          </h2>
          <p className="break-all text-sm">{user.email}</p>
          <p className="mt-1 text-xs text-[#533827]/75">
            Cadastro em {formatDate.format(new Date(user.createdAt))} · {membership.label}
          </p>
        </div>
        <button
          type="button"
          className="club-icon-button"
          aria-label="Fechar"
          onClick={onClose}
          disabled={Boolean(busy)}
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-[#F8ECE3] p-3 text-sm text-[#934620]">
          {error}
        </p>
      )}
      {!detail && !error && (
        <p role="status" className="mt-4 text-sm">
          Carregando dados do usuário…
        </p>
      )}

      {detail && (
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-semibold">
            Justificativa para alterar acesso ou encerrar sessões
            <textarea
              className={`${input} mt-1 w-full py-2`}
              minLength={10}
              maxLength={300}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Descreva o motivo, sem senhas, tokens ou dados sensíveis."
            />
          </label>
          <section className="rounded-xl border border-[#533827]/10 p-3 text-sm" aria-label="Consentimento da conta">
            <p>
              Termos aceitos:{" "}
              {detail.user.termsAcceptedAt ? formatTime.format(new Date(detail.user.termsAcceptedAt)) : "Sem registro"}
            </p>
            <p>Versão: {detail.user.termsVersion || "Sem registro"}</p>
            <p>
              E-mail verificado:{" "}
              {detail.user.emailVerifiedAt ? formatTime.format(new Date(detail.user.emailVerifiedAt)) : "Sem registro"}
            </p>
          </section>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="detail-access" className="block text-sm font-semibold">
                Acesso
              </label>
              <select
                id="detail-access"
                className={input}
                value={access}
                disabled={Boolean(busy) || !can("users.write")}
                onChange={(event) => void changeAccess(event.target.value)}
              >
                {Object.entries(overrideLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="club-button club-button-secondary"
              disabled={Boolean(busy) || !can("users.write")}
              onClick={() => void sendCode()}
            >
              <KeyRound aria-hidden="true" className="h-4 w-4" />
              {busy === "code" ? "Enviando…" : detail.user.needsPassword ? "Gerar código" : "Enviar redefinição"}
            </button>
            <button
              type="button"
              className="club-button club-button-secondary"
              disabled={Boolean(busy) || !can("users.write")}
              onClick={() => void revokeSessions()}
            >
              <MonitorSmartphone aria-hidden="true" className="h-4 w-4" />
              {busy === "sessions" ? "Encerrando…" : "Encerrar sessões"}
            </button>
          </div>

          {code && (
            <div className="rounded-xl border border-[#8C9A76]/30 bg-[#8C9A76]/10 p-3 text-sm">
              {code.sent ? (
                <p role="status">Código de redefinição enviado para {code.email}.</p>
              ) : (
                <>
                  <p role="status" className="font-semibold">
                    Código de primeiro acesso:
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      ref={codeField}
                      readOnly
                      value={code.setupCode ?? ""}
                      className={`${input} flex-1 font-mono`}
                    />
                    <button type="button" className="club-button club-button-secondary" onClick={() => void copyCode()}>
                      Copiar
                    </button>
                  </div>
                  {code.expiresAt && (
                    <p className="mt-1 text-xs">Válido até {formatTime.format(new Date(code.expiresAt))}.</p>
                  )}
                  {codeStatus && (
                    <p role="status" className="mt-1 text-xs">
                      {codeStatus}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <UserGrants userId={user.id} onChanged={async()=>{await load();await onChanged();}}/>
          <section aria-labelledby="detail-pets-heading">
            <h3 id="detail-pets-heading" className="font-heading text-sm font-bold">
              Pets ({detail.pets.length})
            </h3>
            {detail.pets.length === 0 ? (
              <p className="text-sm text-[#533827]/75">Nenhum pet cadastrado.</p>
            ) : (
              <ul className="mt-1 divide-y divide-[#533827]/10 rounded-xl border border-[#533827]/10">
                {detail.pets.map((pet) => (
                  <li key={pet.id} className="p-3 text-sm">
                    <p className="font-semibold">
                      {pet.species === "Gato" ? "🐱" : "🐶"} {pet.name}
                      {pet.lostMode && (
                        <span className="ml-2 rounded-full bg-[#C86432] px-2 py-0.5 text-[10px] font-bold text-white">
                          PERDIDO
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-[#533827]/75">
                      {pet._count.reminders} lembretes · {pet._count.vaccinations} vacinas · {pet._count.weights} pesos
                    </p>
                    {pet.reminders.length > 0 && (
                      <p className="mt-0.5 text-xs text-[#533827]/75">
                        Próximos:{" "}
                        {pet.reminders
                          .map(
                            (reminder) =>
                              `${reminder.title} (${formatDate.format(new Date(`${reminder.nextDueDate}T12:00:00`))})`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            <section aria-labelledby="detail-sessions-heading" className="rounded-xl border border-[#533827]/10 p-3">
              <h3 id="detail-sessions-heading" className="font-heading text-sm font-bold">
                Sessões ativas ({detail.sessions.length})
              </h3>
              {detail.sessions.length === 0 ? (
                <p className="mt-1 text-xs text-[#533827]/75">Nenhuma.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-xs text-[#533827]/80">
                  {detail.sessions.map((session) => (
                    <li key={session.id} className="break-words">
                      {session.userAgent || "Dispositivo desconhecido"} ·{" "}
                      {formatTime.format(new Date(session.lastSeenAt))}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="detail-push-heading" className="rounded-xl border border-[#533827]/10 p-3">
              <h3 id="detail-push-heading" className="font-heading text-sm font-bold">
                Notificações ({detail.pushSubscriptions.length})
              </h3>
              {detail.pushSubscriptions.length === 0 ? (
                <p className="mt-1 text-xs text-[#533827]/75">Nenhum dispositivo.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-xs text-[#533827]/80">
                  {detail.pushSubscriptions.map((device) => (
                    <li key={device.id} className="break-all">
                      {device.host}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section aria-labelledby="detail-subscriptions-heading">
            <h3 id="detail-subscriptions-heading" className="font-heading text-sm font-bold">
              Assinaturas ({detail.subscriptions.length})
            </h3>
            {detail.subscriptions.length === 0 ? (
              <p className="text-sm text-[#533827]/75">Nenhuma assinatura vinculada a este e-mail.</p>
            ) : (
              <ul className="mt-1 divide-y divide-[#533827]/10 rounded-xl border border-[#533827]/10 text-sm">
                {detail.subscriptions.map((subscription) => (
                  <li key={subscription.id} className="p-3">
                    <p className="font-semibold">
                      {statusLabels[subscription.status] ?? subscription.status}
                      {subscription.paidUntil && (
                        <span className="font-normal">
                          {" "}
                          · paga até {formatDate.format(new Date(subscription.paidUntil))}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#533827]/70">
                      {subscription.providerStatus}
                      {subscription.paymentStatus ? ` · pagamento ${subscription.paymentStatus}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </dialog>
  );
}
