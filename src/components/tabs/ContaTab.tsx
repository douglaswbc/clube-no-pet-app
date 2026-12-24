"use client";

import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useEffect, useState, type FormEvent } from "react";
import { Bell, CreditCard, Download, ExternalLink, FileText, Gift, KeyRound, MonitorSmartphone, ShieldCheck, Trash2, User } from "lucide-react";
import { changePasswordSchema, deleteAccountSchema, setupPasswordSchema } from "@/lib/account-form";
import InstallAppCard from "@/components/InstallAppCard";
import SectionTabs from "@/components/SectionTabs";
import AccountPlans from "@/components/AccountPlans";
import NotificationPreferencesCard from "@/components/tabs/NotificationPreferencesCard";
import NotificationsInboxCard from "@/components/tabs/NotificationsInboxCard";
import ReferralCard from "@/components/tabs/ReferralCard";
import { legalPaths } from "@/lib/terms";
import type { ActiveSessionData } from "@/types/app";

interface AccountSettings {
  hasPassword: boolean;
  renewalUrl: string | null;
  membership: { allowed: boolean; label: string };
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
}

const panel = "space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";
const field = "min-h-11 w-full rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3 text-sm";
const label = "mb-1 block text-sm font-semibold";

const contaSections = ["geral", "planos", "indicacoes", "notificacoes", "seguranca"];

export default function ContaTab({ email, name, onNameChange, onAccountDeleted, pets = [], showPlans = false, initialSection, onSectionChange }: { email: string; name?: string; onNameChange?: (nome: string) => void; onAccountDeleted: () => void; pets?: {id:string;name:string}[]; showPlans?: boolean; initialSection?: string; onSectionChange?: (section: string) => void }) {
  const [settings, setSettings] = useState<AccountSettings>();
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [currentPassword, setCurrentPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [sessions, setSessions] = useState<ActiveSessionData[]>();
  const [sessionsError, setSessionsError] = useState("");
  const [endingSessions, setEndingSessions] = useState(false);
  const [profileName, setProfileName] = useState(name ?? "");
  const [profileError, setProfileError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(() => {
    if (initialSection && contaSections.includes(initialSection)) return initialSection;
    if (typeof window === "undefined") return "geral";
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgrade") === "1") return "planos";
    const section = params.get("contaSection") || params.get("section");
    return section && contaSections.includes(section) ? section : "geral";
  });

  useEffect(() => {
    if (initialSection && contaSections.includes(initialSection) && initialSection !== activeSection) {
      setActiveSection(initialSection);
    }
    // Sincroniza apenas quando a prop muda (deep link/voltar/avançar).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSection]);

  function changeSection(section: string) {
    setActiveSection(section);
    onSectionChange?.(section);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    fetch("/api/account", { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar a conta.");
        if (!controller.signal.aborted) setSettings(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message || "Não foi possível carregar a conta.");
      });
    return () => controller.abort();
  }, [loadAttempt]);

  async function loadSessions(signal?: AbortSignal) {
    setSessionsError("");
    try {
      const response = await fetch("/api/account/sessions", { signal, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar as sessões.");
      setSessions(data.sessions ?? []);
    } catch (error) {
      if (!signal?.aborted) setSessionsError(error instanceof Error ? error.message : "Não foi possível carregar as sessões.");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadSessions(controller.signal);
    return () => controller.abort();
  }, []);

  async function endOtherSessions() {
    if (
      !(await confirmAction({
        title: "Encerrar as outras sessões?",
        description: "Os outros dispositivos precisarão entrar novamente.",
        confirmLabel: "Encerrar sessões",
        tone: "danger",
      }))
    ) return;
    setEndingSessions(true);
    try {
      const response = await fetch("/api/account/sessions", { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        notify.error(data.error || "Não foi possível encerrar as sessões.");
        return;
      }
      notify.success("Outras sessões encerradas.");
      await loadSessions();
    } catch {
      notify.error("Erro de conexão ao encerrar as sessões.");
    } finally {
      setEndingSessions(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    setPasswordError("");
    const parsed = settings.hasPassword
      ? changePasswordSchema.safeParse({ currentPassword, newPassword })
      : setupPasswordSchema.safeParse({ setupCode, newPassword });
    if (!parsed.success) {
      setPasswordError(parsed.error.issues[0].message);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("A confirmação precisa ser igual à nova senha.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await response.json();
      if (!response.ok) {
        setPasswordError(data.error || "Não foi possível atualizar a senha.");
        return;
      }
      setSettings({ ...settings, hasPassword: true });
      setCurrentPassword("");
      setSetupCode("");
      setNewPassword("");
      setConfirmPassword("");
      notify.success("Senha salva. As outras sessões foram encerradas.");
    } catch {
      setPasswordError("Não foi possível conectar para atualizar a senha. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    const nome = profileName.trim();
    if (!nome) {
      setProfileError("Informe seu nome.");
      return;
    }
    if (nome.length > 120) {
      setProfileError("Use no máximo 120 caracteres.");
      return;
    }
    setSavingProfile(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome }),
      });
      const data = await response.json();
      if (!response.ok) {
        setProfileError(data.error || "Não foi possível atualizar seus dados.");
        return;
      }
      setProfileName(data.nome);
      onNameChange?.(data.nome);
      notify.success("Dados atualizados.");
    } catch {
      setProfileError("Não foi possível conectar para atualizar seus dados. Tente novamente.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError("");
    const parsed = deleteAccountSchema.safeParse({ currentPassword: deletePassword, confirmation });
    if (!parsed.success) {
      setDeleteError(parsed.error.issues[0].message);
      return;
    }
    setDeleting(true);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await response.json();
      if (!response.ok) {
        setDeleteError(data.error || "Não foi possível excluir a conta.");
        return;
      }
      notify.success("Conta excluída.");
      onAccountDeleted();
    } catch {
      setDeleteError("Não foi possível conectar para excluir a conta. Tente novamente.");
    } finally {
      setDeleting(false);
    }
  }

  const sections = [
    { id: "geral", label: "Geral", icon: User },
    { id: "planos", label: "Plano e cobrança", icon: CreditCard },
    { id: "indicacoes", label: "Indicações", icon: Gift },
    { id: "notificacoes", label: "Notificações", icon: Bell },
    { id: "seguranca", label: "Segurança e dados", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-4">
      <header>
        <h2 className="font-heading text-2xl font-bold">Minha conta</h2>
        <p className="mt-1 break-words text-sm text-[#533827]/75">{email}</p>
      </header>

      <SectionTabs
        idPrefix="conta"
        ariaLabel="Seções da conta"
        tabs={sections}
        activeId={activeSection}
        onChange={changeSection}
      />

      <div role="tabpanel" id="conta-panel-geral" aria-labelledby="conta-tab-geral" hidden={activeSection !== "geral"} className="space-y-4">
        <InstallAppCard />

        <section className={panel} aria-labelledby="account-profile-heading">
          <h3 id="account-profile-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
            <FileText aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Seus dados
          </h3>
          <form className="space-y-3" onSubmit={saveProfile} noValidate>
            <div>
              <label htmlFor="account-name" className={label}>Nome</label>
              <input id="account-name" type="text" autoComplete="name" required maxLength={120}
                className={field} value={profileName} onChange={(event) => setProfileName(event.target.value)} />
            </div>
            <div>
              <span className={label}>E-mail</span>
              <p className="break-words text-sm text-[#533827]/80">{email}</p>
              <p className="mt-1 text-xs text-[#533827]/70">A troca de e-mail exige verificação do novo endereço e será habilitada em uma próxima atualização.</p>
            </div>
            {profileError && <p role="alert" className="text-sm text-[#934620]">{profileError}</p>}
            <button type="submit" className="club-button club-button-primary" disabled={savingProfile}>
              {savingProfile ? "Salvando…" : "Salvar dados"}
            </button>
          </form>
        </section>

        <section className={panel} aria-labelledby="account-documents-heading">
          <h3 id="account-documents-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
            <FileText aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Documentos e assinatura
          </h3>
          <p className="text-sm text-[#533827]/80">
            Consulte as regras do serviço, o tratamento dos seus dados e como cancelar ou pedir reembolso.
          </p>
          <ul className="space-y-1.5 text-sm">
            <li>
              <a href={legalPaths.terms} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                Termos de Uso
              </a>
            </li>
            <li>
              <a href={legalPaths.privacy} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                Política de Privacidade
              </a>
            </li>
            <li>
              <a href={legalPaths.refund} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                Cancelamento e reembolso
              </a>
            </li>
          </ul>
          {settings && (
            <p className="text-xs text-[#533827]/70">
              {settings.termsAcceptedAt
                ? `Aceite registrado em ${new Date(settings.termsAcceptedAt).toLocaleDateString("pt-BR")} (versão ${settings.termsVersion}).`
                : "Aceite pendente. Use o aviso no topo do aplicativo para registrar."}
            </p>
          )}
        </section>
      </div>

      <div role="tabpanel" id="conta-panel-planos" aria-labelledby="conta-tab-planos" hidden={activeSection !== "planos"}>
        {showPlans ? (
          <AccountPlans />
        ) : settings ? (
          <section className={panel} aria-labelledby="account-subscription-heading">
            <h3 id="account-subscription-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
              <CreditCard aria-hidden="true" className="h-5 w-5 text-[#934620]" />
              Assinatura
            </h3>
            <p className="text-sm font-semibold">{settings.membership.label}</p>
            {settings.renewalUrl ? (
              <a href={settings.renewalUrl} target="_blank" rel="noopener noreferrer" className="club-button club-button-secondary">
                Renovar assinatura
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </a>
            ) : <p className="text-sm text-[#533827]/80">A renovação online está indisponível no momento.</p>}
            {!settings.membership.allowed && (
              <button type="button" className="club-button club-button-secondary" onClick={() => window.location.reload()}>
                Atualizar acesso
              </button>
            )}
          </section>
        ) : (
          <p role="status" className="text-sm">Carregando sua assinatura…</p>
        )}
      </div>

      <div role="tabpanel" id="conta-panel-indicacoes" aria-labelledby="conta-tab-indicacoes" hidden={activeSection !== "indicacoes"}>
        <ReferralCard />
      </div>

      <div role="tabpanel" id="conta-panel-notificacoes" aria-labelledby="conta-tab-notificacoes" hidden={activeSection !== "notificacoes"} className="space-y-4">
        <NotificationsInboxCard />
        <NotificationPreferencesCard />
      </div>

      <div role="tabpanel" id="conta-panel-seguranca" aria-labelledby="conta-tab-seguranca" hidden={activeSection !== "seguranca"} className="space-y-4">
        {settings ? (
          <>
            <section className={panel} aria-labelledby="account-password-heading">
              <h3 id="account-password-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
                <KeyRound aria-hidden="true" className="h-5 w-5 text-[#934620]" />
                {settings.hasPassword ? "Alterar senha" : "Definir senha pessoal"}
              </h3>
              <form className="space-y-3" onSubmit={savePassword} noValidate>
                {settings.hasPassword ? (
                  <div>
                    <label htmlFor="account-current-password" className={label}>Senha atual</label>
                    <input id="account-current-password" type="password" autoComplete="current-password" required maxLength={128}
                      className={field} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="account-setup-code" className={label}>Código individual de migração</label>
                    <input id="account-setup-code" type="password" autoComplete="one-time-code" required
                      className={field} value={setupCode} onChange={(event) => setSetupCode(event.target.value)}
                      aria-describedby="account-setup-hint" />
                    <p id="account-setup-hint" className="mt-1 text-xs text-[#533827]/75">Solicite o código individual ao responsável pelo Clube Nó Pet.</p>
                  </div>
                )}
                <div>
                  <label htmlFor="account-new-password" className={label}>Nova senha</label>
                  <input id="account-new-password" type="password" autoComplete="new-password" required maxLength={128}
                    className={field} value={newPassword} onChange={(event) => setNewPassword(event.target.value)}
                    aria-describedby="account-password-hint" />
                  <p id="account-password-hint" className="mt-1 text-xs text-[#533827]/75">Use pelo menos 12 caracteres.</p>
                </div>
                <div>
                  <label htmlFor="account-confirm-password" className={label}>Confirmar nova senha</label>
                  <input id="account-confirm-password" type="password" autoComplete="new-password" required maxLength={128}
                    className={field} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
                </div>
                {passwordError && <p role="alert" className="text-sm text-[#934620]">{passwordError}</p>}
                <button type="submit" className="club-button club-button-primary" disabled={saving}>
                  {saving ? "Salvando…" : "Salvar senha"}
                </button>
              </form>
            </section>

            <section className={panel} aria-labelledby="account-privacy-heading">
              <h3 id="account-privacy-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
                <Download aria-hidden="true" className="h-5 w-5 text-[#934620]" />
                Privacidade e dados
              </h3>
              <p className="text-sm text-[#533827]/80">
                Baixe uma cópia dos seus dados pessoais: conta, pets, tutores, lembretes, vacinas, pesos, checklist e favoritos.
              </p>
              <a href="/api/account/export" className="club-button club-button-secondary" download>
                <Download aria-hidden="true" className="h-4 w-4" />
                Baixar meus dados (JSON)
              </a>
            </section>

            <section className={panel} aria-labelledby="account-sessions-heading">
              <h3 id="account-sessions-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
                <MonitorSmartphone aria-hidden="true" className="h-5 w-5 text-[#934620]" />
                Sessões ativas
              </h3>
              {sessionsError && <p role="alert" className="text-sm text-[#934620]">{sessionsError}</p>}
              {!sessions ? (
                <p role="status" className="text-sm">Carregando sessões…</p>
              ) : sessions.length === 0 ? (
                <p className="text-sm text-[#533827]/80">Nenhuma sessão ativa encontrada.</p>
              ) : (
                <ul className="space-y-2">
                  {sessions.map((session) => (
                    <li key={session.id} className="rounded-xl border border-[#533827]/10 p-3 text-sm">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className="break-words">{session.userAgent || "Dispositivo desconhecido"}</span>
                        {session.current && (
                          <span className="rounded-full bg-[#8C9A76]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                            Esta sessão
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[#533827]/70">
                        Iniciada em {new Date(session.createdAt).toLocaleString("pt-BR")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="club-button club-button-secondary" onClick={() => void endOtherSessions()} disabled={endingSessions}>
                <MonitorSmartphone aria-hidden="true" className="h-4 w-4" />
                {endingSessions ? "Encerrando…" : "Sair dos outros dispositivos"}
              </button>
            </section>

            <details className={panel}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-1 font-heading text-lg font-bold text-[#934620]">
                <Trash2 aria-hidden="true" className="h-5 w-5" />
                Excluir conta
              </summary>
              <p className="text-sm">Esta ação é permanente e remove sua conta, seus pets, lembretes, anexos de vacinas e páginas de identificação por QR Code.</p>
              <p className="text-sm text-[#533827]/80">Para cancelar uma cobrança recorrente, use a plataforma da assinatura.</p>
              {settings.hasPassword ? (
                <form onSubmit={deleteAccount} className="space-y-3" noValidate>
                  <div>
                    <label htmlFor="account-delete-password" className={label}>Senha atual</label>
                    <input id="account-delete-password" type="password" autoComplete="current-password" required maxLength={128}
                      className={field} value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="account-delete-confirmation" className={label}>Digite EXCLUIR para confirmar</label>
                    <input id="account-delete-confirmation" type="text" autoComplete="off" required
                      className={field} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                  </div>
                  {deleteError && <p role="alert" className="text-sm text-[#934620]">{deleteError}</p>}
                  <button type="submit" className="club-button club-button-primary" disabled={deleting}>
                    {deleting ? "Excluindo…" : "Excluir minha conta"}
                  </button>
                </form>
              ) : <p className="text-sm font-semibold">Defina sua senha pessoal para confirmar a exclusão.</p>}
            </details>
          </>
        ) : loadError ? (
          <section className={panel}>
            <p role="alert" className="text-sm text-[#934620]">{loadError}</p>
            <button type="button" className="club-button club-button-secondary" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Tentar novamente</button>
          </section>
        ) : (
          <p role="status" className="text-sm">Carregando as opções de segurança…</p>
        )}
      </div>
    </div>
  );
}
