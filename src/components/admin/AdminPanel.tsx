"use client";

import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MonitorSmartphone,
  PawPrint,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import SectionTabs from "@/components/SectionTabs";
import type { AdminPagination } from "@/lib/admin-pagination";
import { brlToCents, centsToBrlInput, formatBRL, monthlyFromAnnual } from "@/lib/money";

const input = "min-h-11 min-w-0 rounded-xl border border-[#533827]/20 bg-white px-3 text-sm";
const panel = "rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";
const overrideLabels: Record<string, string> = {
  automatic: "Automático",
  allowed: "Liberado manualmente",
  blocked: "Suspenso",
};
const statusLabels: Record<string, string> = {
  active: "Ativa",
  pending: "Pendente",
  canceled: "Cancelada",
  past_due: "Pausada",
  refunded: "Estornada",
};
const auditLabels: Record<string, string> = {
  login: "Entrou no painel",
  logout: "Saiu do painel",
  user_created: "Cadastrou usuário",
  user_deleted: "Excluiu usuário",
  access_changed: "Alterou acesso",
  setup_code_issued: "Gerou código de acesso",
  password_reset_sent: "Enviou redefinição de senha",
  sessions_revoked: "Encerrou sessões",
  subscription_linked: "Vinculou assinatura",
  subscription_unlinked: "Desvinculou assinatura",
  reminders_run: "Executou lembretes",
  email_tested: "Testou o envio de e-mail",
  legal_updated: "Atualizou documentos legais",
};
const formatDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const formatTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

interface AdminUser {
  id: string;
  email: string;
  nome: string;
  createdAt: string;
  accessOverride: string;
  needsPassword: boolean;
  lastAccessAt: string | null;
  petsCount: number;
  pushDevices: number;
  membership: { allowed: boolean; label: string };
}

interface UserPage extends AdminPagination {
  users: AdminUser[];
}

interface BillingSubscription {
  id: string;
  provider: string;
  email: string | null;
  status: string;
  paidUntil: string | null;
  providerStatus: string;
  paymentStatus: string | null;
  paymentPeriodAt: string | null;
  eventAt: string;
  updatedAt: string;
}

interface BillingData extends AdminPagination {
  configured: boolean;
  webhookPath: string;
  subscriptions: BillingSubscription[];
  counts: { total: number; active: number; expiring: number; pending: number; canceled: number; refunded: number };
  lastEvent: { type: string; receivedAt: string } | null;
}

interface ReminderRunInfo {
  id: string;
  trigger: string;
  startedAt: string;
  finishedAt: string | null;
  checkedDate: string;
  checked: number;
  eligible: number;
  sentNotifications: number;
  failedSubscriptions: number;
  remindersMarked: number;
  ok: boolean;
  error: string;
}

interface OverviewData {
  generatedAt: string;
  users: { total: number; newLast30Days: number; withoutPassword: number; manualAllowed: number; blocked: number };
  subscriptions: { active: number; expiringSoon: number; pendingOrExpired: number; canceled: number; refunded: number };
  pets: { total: number; lost: number };
  reminders: { pending: number; overdue: number; nextSevenDays: number; withoutPush: number };
  pushDevices: number;
  activeSessions: number;
  lastEvent: { type: string; receivedAt: string } | null;
  lastRun: ReminderRunInfo | null;
  hotmartConfigured: boolean;
  webhookPath: string;
}

interface AuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

interface AuditData extends AdminPagination {
  logs: AuditEntry[];
}

type LegalField = "companyName" | "cnpj" | "address" | "supportEmail" | "dpoEmail" | "jurisdiction";

interface LegalSettingsResponse extends Record<LegalField, string> {
  priceMonthlyCents: number;
  priceAnnualCents: number;
  checkoutMonthlyUrl: string;
  checkoutAnnualUrl: string;
  affiliateUrl: string;
  affiliateFirstPercent: number;
  affiliateRecurringPercent: number;
  affiliateAnnualPercent: number;
  siteUrl: string;
  storeUrl: string;
  alertEmail: string;
  requirePaidSubscription: boolean;
  sightingRetentionDays: number;
  vapidPublicKey: string;
  vapidSubject: string;
  updatedAt: string | null;
  updatedBy: string;
}

interface LegalFormValues extends Record<LegalField, string> {
  priceMonthly: string;
  priceAnnual: string;
  checkoutMonthlyUrl: string;
  checkoutAnnualUrl: string;
  affiliateUrl: string;
  affiliateFirstPercent: string;
  affiliateRecurringPercent: string;
  affiliateAnnualPercent: string;
  siteUrl: string;
  storeUrl: string;
  alertEmail: string;
  requirePaidSubscription: boolean;
  sightingRetentionDays: string;
  vapidPublicKey: string;
  vapidSubject: string;
}

interface LegalDocuments {
  settings: LegalSettingsResponse;
  missingFields: LegalField[];
}

const legalFieldLabels: Record<LegalField, string> = {
  companyName: "razão social",
  cnpj: "CNPJ",
  address: "endereço",
  supportEmail: "e-mail de suporte",
  dpoEmail: "e-mail do encarregado",
  jurisdiction: "cidade/UF do foro",
};

const legalPreviewLinks = [
  { href: "/", label: "Página de vendas" },
  { href: "/afiliados", label: "Programa de afiliados" },
  { href: "/legal/termos", label: "Termos de Uso" },
  { href: "/legal/privacidade", label: "Política de Privacidade" },
  { href: "/legal/reembolso", label: "Cancelamento e reembolso" },
];

interface UserDetail {
  user: AdminUser & { accessOverride: string };
  pets: {
    id: string;
    name: string;
    species: string;
    lostMode: boolean;
    createdAt: string;
    _count: { reminders: number; vaccinations: number; weights: number };
    reminders: { id: string; title: string; category: string; nextDueDate: string }[];
  }[];
  sessions: { id: string; userAgent: string; createdAt: string; lastSeenAt: string }[];
  pushSubscriptions: { id: string; host: string; createdAt: string }[];
  subscriptions: BillingSubscription[];
}

interface CodeResult {
  email?: string;
  setupCode?: string;
  expiresAt?: string;
  sent?: boolean;
}

type AdminSection = "visao" | "usuarios" | "assinaturas" | "documentos" | "operacoes";

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Não foi possível concluir a solicitação.");
  return result as T;
}

function Pagination({
  pagination, itemCountLabel, label, disabled, onPageChange,
}: {
  pagination: AdminPagination;
  itemCountLabel: string;
  label: string;
  disabled: boolean;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm">{itemCountLabel}</p>
      <PaginationControls page={pagination.page} totalPages={pagination.totalPages} label={label}
        disabled={disabled} onPageChange={onPageChange} />
    </div>
  );
}

function KpiCard({ label, value, hint, icon: Icon, tone = "default" }: {
  label: string;
  value: number | string;
  hint?: string;
  icon: typeof Users;
  tone?: "default" | "attention" | "good";
}) {
  const toneClass = tone === "attention"
    ? "border-[#C86432]/30 bg-[#F8ECE3]/70"
    : tone === "good"
      ? "border-[#8C9A76]/30 bg-[#8C9A76]/10"
      : "border-[#533827]/10 bg-white";
  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#533827]/75">{label}</p>
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#934620]" />
      </div>
      <p className="mt-1 font-heading text-2xl font-bold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-[#533827]/70">{hint}</p>}
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("");
  return (
    <div>
      <label className="block text-sm font-semibold">{label}</label>
      <div className="mt-1 flex flex-wrap gap-2">
        <input className={`${input} flex-1`} readOnly value={value} />
        <button
          type="button"
          className="club-button club-button-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setStatus("Copiado.");
            } catch {
              setStatus("Selecione o texto para copiar.");
            }
          }}
        >
          <Copy aria-hidden="true" className="h-4 w-4" /> Copiar
        </button>
      </div>
      {status && <p role="status" className="mt-1 text-xs">{status}</p>}
    </div>
  );
}

function InviteUserDialog({ target, onClose, onCreated }: {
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
        ...(target ? {} : {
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
    <dialog ref={dialog} aria-labelledby="admin-invite-heading"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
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
              O titular de <strong>{invite.email}</strong> receberá um código para redefinir a senha.
              O código vale por 15 minutos.
            </p>
          ) : (
            <>
              <p className="break-words text-sm">
                Entregue o código ao titular de <strong>{invite.email}</strong>. Para criar a senha, ele deve abrir
                <strong> Primeiro acesso</strong>, escolher <strong>Recebi um código do administrador</strong> e informar o mesmo e-mail.
              </p>
              {invite.expiresAt && <p className="text-sm">Válido até {formatTime.format(new Date(invite.expiresAt))}.</p>}
              <label className="block text-sm font-semibold" htmlFor="admin-invite-code">Código individual</label>
              <div className="flex flex-wrap gap-2">
                <input id="admin-invite-code" className={`${input} flex-1 font-mono`} ref={codeField} value={invite.setupCode ?? ""} readOnly />
                <button type="button" className="club-button club-button-secondary" onClick={() => void copyCode()}>Copiar código</button>
              </div>
              {copyStatus && <p role="status" className="text-sm">{copyStatus}</p>}
            </>
          )}
          <div className="flex justify-end">
            <button type="button" className="club-button club-button-primary" onClick={onClose}>Concluir</button>
          </div>
        </div>
      ) : (
        <form onSubmit={issue} className="mt-4 space-y-3">
          {target ? (
            <p className="break-words text-sm">
              {target.needsPassword
                ? <>O novo código substitui o anterior para <strong>{target.email}</strong>.</>
                : <>Um código de redefinição será enviado para <strong>{target.email}</strong>.</>}
            </p>
          ) : (
            <>
              <label className="block text-sm font-semibold" htmlFor="admin-invite-name">Nome</label>
              <input id="admin-invite-name" name="nome" className={`${input} w-full`} autoComplete="off" required maxLength={100} autoFocus disabled={saving} />
              <label className="block text-sm font-semibold" htmlFor="admin-invite-email">E-mail</label>
              <input id="admin-invite-email" name="email" type="email" className={`${input} w-full`} autoComplete="off" required maxLength={254} disabled={saving} />
            </>
          )}
          {error && <p role="alert" className="text-sm text-[#934620]">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="club-button club-button-secondary" disabled={saving} onClick={onClose}>Cancelar</button>
            <button type="submit" className="club-button club-button-primary" disabled={saving}>
              {saving ? "Salvando…" : target ? "Enviar código" : "Cadastrar usuário"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function DeleteUserDialog({ user, onCancel, onDeleted }: {
  user: AdminUser;
  onCancel: () => void;
  onDeleted: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const matches = email.trim().toLowerCase() === user.email.toLowerCase();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!matches || deleting) return;
    setError("");
    setDeleting(true);
    try {
      await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      await onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível excluir o usuário.");
      setDeleting(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="delete-user-heading"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => { event.preventDefault(); if (!deleting) onCancel(); }}>
      <h2 id="delete-user-heading" className="font-heading text-xl font-bold text-[#934620]">Excluir usuário</h2>
      <p className="mt-2 break-words text-sm">A exclusão remove permanentemente a conta de <strong>{user.nome}</strong>, os pets cadastrados, os lembretes e os links dos QR Codes.</p>
      <p className="mt-2 text-sm text-[#533827]/80">Se houver cobrança recorrente, gerencie-a na Hotmart.</p>
      <form onSubmit={remove} className="mt-4 space-y-3">
        <label htmlFor="admin-delete-confirmation" className="block break-all text-sm font-semibold">
          Digite {user.email} para confirmar.
        </label>
        <input id="admin-delete-confirmation" type="email" required autoComplete="off" autoFocus
          className={`${input} w-full`} value={email} onChange={(event) => setEmail(event.target.value)} disabled={deleting} />
        {error && <p role="alert" className="text-sm text-[#934620]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="club-button club-button-secondary" disabled={deleting} onClick={onCancel}>Cancelar</button>
          <button type="submit" className="club-button club-button-primary" disabled={!matches || deleting}>
            {deleting ? "Excluindo…" : "Excluir definitivamente"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function UserDetailDialog({ user, onClose, onChanged }: {
  user: AdminUser;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const [detail, setDetail] = useState<UserDetail>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [code, setCode] = useState<CodeResult>();
  const [codeStatus, setCodeStatus] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError("");
    try {
      const data = await requestJson<UserDetail>(`/api/admin/users/${encodeURIComponent(user.id)}`, { signal, cache: "no-store" });
      if (!signal?.aborted) setDetail(data);
    } catch (failure) {
      if (!signal?.aborted) setError(failure instanceof Error ? failure.message : "Não foi possível carregar o usuário.");
    }
  }, [user.id]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function changeAccess(value: string) {
    setBusy("access");
    try {
      await requestJson(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessOverride: value }),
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
    if (
      !(await confirmAction({
        title: "Encerrar todas as sessões?",
        description: "Todos os dispositivos deste usuário precisarão entrar novamente.",
        confirmLabel: "Encerrar sessões",
        tone: "danger",
      }))
    ) return;
    setBusy("sessions");
    try {
      const result = await requestJson<{ revoked: number }>(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revokeSessions" }),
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
      const result = await requestJson<CodeResult>(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "POST" });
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
    <dialog ref={dialog} aria-labelledby="user-detail-heading"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="user-detail-heading" className="break-words font-heading text-xl font-bold text-[#934620]">{user.nome}</h2>
          <p className="break-all text-sm">{user.email}</p>
          <p className="mt-1 text-xs text-[#533827]/75">
            Cadastro em {formatDate.format(new Date(user.createdAt))} · {membership.label}
          </p>
        </div>
        <button type="button" className="club-icon-button" aria-label="Fechar" onClick={onClose} disabled={Boolean(busy)}>
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl bg-[#F8ECE3] p-3 text-sm text-[#934620]">{error}</p>}
      {!detail && !error && <p role="status" className="mt-4 text-sm">Carregando dados do usuário…</p>}

      {detail && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="detail-access" className="block text-sm font-semibold">Acesso</label>
              <select id="detail-access" className={input} value={access} disabled={Boolean(busy)}
                onChange={(event) => void changeAccess(event.target.value)}>
                {Object.entries(overrideLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <button type="button" className="club-button club-button-secondary" disabled={Boolean(busy)} onClick={() => void sendCode()}>
              <KeyRound aria-hidden="true" className="h-4 w-4" />
              {busy === "code" ? "Enviando…" : detail.user.needsPassword ? "Gerar código" : "Enviar redefinição"}
            </button>
            <button type="button" className="club-button club-button-secondary" disabled={Boolean(busy)} onClick={() => void revokeSessions()}>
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
                  <p role="status" className="font-semibold">Código de primeiro acesso:</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input ref={codeField} readOnly value={code.setupCode ?? ""} className={`${input} flex-1 font-mono`} />
                    <button type="button" className="club-button club-button-secondary" onClick={() => void copyCode()}>Copiar</button>
                  </div>
                  {code.expiresAt && <p className="mt-1 text-xs">Válido até {formatTime.format(new Date(code.expiresAt))}.</p>}
                  {codeStatus && <p role="status" className="mt-1 text-xs">{codeStatus}</p>}
                </>
              )}
            </div>
          )}

          <section aria-labelledby="detail-pets-heading">
            <h3 id="detail-pets-heading" className="font-heading text-sm font-bold">Pets ({detail.pets.length})</h3>
            {detail.pets.length === 0 ? <p className="text-sm text-[#533827]/75">Nenhum pet cadastrado.</p> : (
              <ul className="mt-1 divide-y divide-[#533827]/10 rounded-xl border border-[#533827]/10">
                {detail.pets.map((pet) => (
                  <li key={pet.id} className="p-3 text-sm">
                    <p className="font-semibold">
                      {pet.species === "Gato" ? "🐱" : "🐶"} {pet.name}
                      {pet.lostMode && <span className="ml-2 rounded-full bg-[#C86432] px-2 py-0.5 text-[10px] font-bold text-white">PERDIDO</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-[#533827]/75">
                      {pet._count.reminders} lembretes · {pet._count.vaccinations} vacinas · {pet._count.weights} pesos
                    </p>
                    {pet.reminders.length > 0 && (
                      <p className="mt-0.5 text-xs text-[#533827]/75">
                        Próximos: {pet.reminders.map((reminder) => `${reminder.title} (${formatDate.format(new Date(`${reminder.nextDueDate}T12:00:00`))})`).join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            <section aria-labelledby="detail-sessions-heading" className="rounded-xl border border-[#533827]/10 p-3">
              <h3 id="detail-sessions-heading" className="font-heading text-sm font-bold">Sessões ativas ({detail.sessions.length})</h3>
              {detail.sessions.length === 0 ? <p className="mt-1 text-xs text-[#533827]/75">Nenhuma.</p> : (
                <ul className="mt-1 space-y-1 text-xs text-[#533827]/80">
                  {detail.sessions.map((session) => (
                    <li key={session.id} className="break-words">
                      {session.userAgent || "Dispositivo desconhecido"} · {formatTime.format(new Date(session.lastSeenAt))}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="detail-push-heading" className="rounded-xl border border-[#533827]/10 p-3">
              <h3 id="detail-push-heading" className="font-heading text-sm font-bold">Notificações ({detail.pushSubscriptions.length})</h3>
              {detail.pushSubscriptions.length === 0 ? <p className="mt-1 text-xs text-[#533827]/75">Nenhum dispositivo.</p> : (
                <ul className="mt-1 space-y-1 text-xs text-[#533827]/80">
                  {detail.pushSubscriptions.map((device) => <li key={device.id} className="break-all">{device.host}</li>)}
                </ul>
              )}
            </section>
          </div>

          <section aria-labelledby="detail-subscriptions-heading">
            <h3 id="detail-subscriptions-heading" className="font-heading text-sm font-bold">Assinaturas ({detail.subscriptions.length})</h3>
            {detail.subscriptions.length === 0 ? <p className="text-sm text-[#533827]/75">Nenhuma assinatura vinculada a este e-mail.</p> : (
              <ul className="mt-1 divide-y divide-[#533827]/10 rounded-xl border border-[#533827]/10 text-sm">
                {detail.subscriptions.map((subscription) => (
                  <li key={subscription.id} className="p-3">
                    <p className="font-semibold">{statusLabels[subscription.status] ?? subscription.status}
                      {subscription.paidUntil && <span className="font-normal"> · paga até {formatDate.format(new Date(subscription.paidUntil))}</span>}
                    </p>
                    <p className="text-xs text-[#533827]/70">{subscription.providerStatus}{subscription.paymentStatus ? ` · pagamento ${subscription.paymentStatus}` : ""}</p>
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

function AdminLogin({ configured }: { configured: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await requestJson("/api/admin/session", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
      });
      window.location.reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível entrar.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-lg items-center px-4 py-8">
      <section className={`${panel} w-full space-y-5`}>
        <ShieldCheck aria-hidden="true" className="h-8 w-8 text-[#934620]" />
        <div><h1 className="font-heading text-2xl font-bold">Administração</h1><p className="text-sm">Clube Nó Pet</p></div>
        {configured ? (
          <form onSubmit={signIn} className="space-y-3">
            <label className="block text-sm font-semibold" htmlFor="admin-email">E-mail administrativo</label>
            <input id="admin-email" className={`${input} w-full`} type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
            <label className="block text-sm font-semibold" htmlFor="admin-password">Senha administrativa</label>
            <input id="admin-password" className={`${input} w-full`} type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            {error && <p role="alert" className="text-sm text-[#934620]">{error}</p>}
            <button type="submit" disabled={busy} className="club-button club-button-primary w-full">{busy ? "Entrando…" : "Entrar no painel"}</button>
            <p className="text-xs text-[#533827]/70">Após várias tentativas, aguarde 15 minutos antes de tentar novamente.</p>
          </form>
        ) : <p className="text-sm">Configure as credenciais administrativas no servidor para ativar o painel.</p>}
        <a href="/app" className="text-sm font-semibold text-[#934620] underline">Voltar ao Clube</a>
      </section>
    </main>
  );
}

function formFromLegalSettings(settings: LegalSettingsResponse): LegalFormValues {
  return {
    companyName: settings.companyName,
    cnpj: settings.cnpj,
    address: settings.address,
    supportEmail: settings.supportEmail,
    dpoEmail: settings.dpoEmail,
    jurisdiction: settings.jurisdiction,
    priceMonthly: centsToBrlInput(settings.priceMonthlyCents),
    priceAnnual: centsToBrlInput(settings.priceAnnualCents),
    checkoutMonthlyUrl: settings.checkoutMonthlyUrl,
    checkoutAnnualUrl: settings.checkoutAnnualUrl,
    affiliateUrl: settings.affiliateUrl,
    affiliateFirstPercent: String(settings.affiliateFirstPercent),
    affiliateRecurringPercent: String(settings.affiliateRecurringPercent),
    affiliateAnnualPercent: String(settings.affiliateAnnualPercent),
    siteUrl: settings.siteUrl,
    storeUrl: settings.storeUrl,
    alertEmail: settings.alertEmail,
    requirePaidSubscription: settings.requirePaidSubscription,
    sightingRetentionDays: String(settings.sightingRetentionDays),
    vapidPublicKey: settings.vapidPublicKey,
    vapidSubject: settings.vapidSubject,
  };
}

function percentValue(value: string) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(100, Math.max(0, parsed));
}

function LegalDocumentsCard({ data, onSaved }: { data: LegalDocuments; onSaved: (data: LegalDocuments) => void }) {
  const [values, setValues] = useState<LegalFormValues>(() => formFromLegalSettings(data.settings));
  const [saving, setSaving] = useState(false);

  const cadastralFields: { field: LegalField; label: string; type?: string; placeholder: string; wide?: boolean }[] = [
    { field: "companyName", label: "Razão social", placeholder: "Ex.: Clube Nó Pet Tecnologia Ltda." },
    { field: "cnpj", label: "CNPJ", placeholder: "00.000.000/0000-00" },
    { field: "address", label: "Endereço da sede", placeholder: "Rua, número, complemento, bairro, cidade e UF", wide: true },
    { field: "supportEmail", label: "E-mail de suporte", type: "email", placeholder: "suporte@seudominio.com.br" },
    { field: "dpoEmail", label: "E-mail do encarregado (DPO)", type: "email", placeholder: "privacidade@seudominio.com.br" },
    { field: "jurisdiction", label: "Cidade/UF do foro", placeholder: "São Paulo/SP" },
  ];

  const offerMissing = [
    data.settings.priceMonthlyCents <= 0 ? "preço do mensal" : null,
    data.settings.priceAnnualCents <= 0 ? "preço do anual" : null,
    !data.settings.checkoutMonthlyUrl.trim() ? "link do mensal" : null,
    !data.settings.checkoutAnnualUrl.trim() ? "link do anual" : null,
    !data.settings.affiliateUrl.trim() ? "link de afiliados" : null,
  ].filter((item): item is string => Boolean(item));

  const monthlyCents = brlToCents(values.priceMonthly);
  const annualCents = brlToCents(values.priceAnnual);
  const retentionDays = (() => {
    const parsed = Number.parseInt(values.sightingRetentionDays, 10);
    if (!Number.isFinite(parsed)) return 365;
    return Math.min(3650, Math.max(1, parsed));
  })();

  function update<K extends keyof LegalFormValues>(field: K, value: LegalFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await requestJson<LegalDocuments>("/api/admin/legal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: values.companyName,
          cnpj: values.cnpj,
          address: values.address,
          supportEmail: values.supportEmail,
          dpoEmail: values.dpoEmail,
          jurisdiction: values.jurisdiction,
          priceMonthlyCents: monthlyCents,
          priceAnnualCents: annualCents,
          checkoutMonthlyUrl: values.checkoutMonthlyUrl.trim(),
          checkoutAnnualUrl: values.checkoutAnnualUrl.trim(),
          affiliateUrl: values.affiliateUrl.trim(),
          affiliateFirstPercent: percentValue(values.affiliateFirstPercent),
          affiliateRecurringPercent: percentValue(values.affiliateRecurringPercent),
          affiliateAnnualPercent: percentValue(values.affiliateAnnualPercent),
          siteUrl: values.siteUrl.trim(),
          storeUrl: values.storeUrl.trim(),
          alertEmail: values.alertEmail.trim(),
          requirePaidSubscription: values.requirePaidSubscription,
          sightingRetentionDays: retentionDays,
          vapidPublicKey: values.vapidPublicKey.trim(),
          vapidSubject: values.vapidSubject.trim(),
        }),
      });
      setValues(formFromLegalSettings(result.settings));
      onSaved(result);
      notify.success("Documentos e oferta atualizados.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível salvar os documentos legais.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={panel} aria-labelledby="admin-legal-heading">
      <h2 id="admin-legal-heading" className="flex items-center gap-2 font-heading text-xl font-bold">
        <ScrollText aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Documentos legais e oferta
      </h2>
      <p className="mt-1 text-sm text-[#533827]/80">
        Os dados cadastrais aparecem nos Termos de Uso, na Política de Privacidade e na Política de
        Cancelamento e Reembolso. Os campos de oferta alimentam a página de vendas, a página de afiliados e
        os documentos legais. Campos vazios ficam como <strong>[PREENCHER: ...]</strong> e a página mostra um
        aviso de documento em revisão.
      </p>

      {data.missingFields.length === 0 ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#8C9A76]/30 bg-[#8C9A76]/10 p-3 text-sm">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#4d6840]" />
          Todos os dados cadastrais estão publicados nos documentos legais.
        </p>
      ) : (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#DF8A58]/40 bg-[#F8ECE3]/70 p-3 text-sm">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#934620]" />
          <span>
            Ainda falta preencher: {data.missingFields.map((field) => legalFieldLabels[field]).join(", ")}.
            Enquanto isso, as páginas públicas exibem o marcador no lugar do dado.
          </span>
        </p>
      )}

      {offerMissing.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#DF8A58]/40 bg-[#F8ECE3]/70 p-3 text-sm">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#934620]" />
          <span>
            Oferta ainda não configurada: {offerMissing.join(", ")}. Enquanto isso, o site usa o preço padrão
            do código e o link do mensal como fallback.
          </span>
        </p>
      )}

      <form className="mt-4 space-y-5" onSubmit={save}>
        <fieldset>
          <legend className="font-heading text-sm font-bold text-[#533827]">Dados cadastrais</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {cadastralFields.map(({ field, label, type = "text", placeholder, wide }) => (
              <div key={field} className={wide ? "sm:col-span-2" : undefined}>
                <label htmlFor={`legal-${field}`} className="mb-1 block text-xs font-semibold text-[#533827]">{label}</label>
                <input
                  id={`legal-${field}`}
                  type={type}
                  className={`${input} w-full`}
                  value={values[field]}
                  placeholder={placeholder}
                  maxLength={field === "address" ? 240 : field === "cnpj" ? 20 : field === "companyName" ? 160 : field === "jurisdiction" ? 120 : 254}
                  onChange={(event) => update(field, event.target.value)}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-4">
          <h3 className="font-heading text-sm font-bold text-[#533827]">Oferta e links</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[#533827]/75">
            Alterações aqui valem imediatamente na página de vendas, sem novo build. Os links precisam ser
            <strong> https</strong> e apontar para o checkout de cada plano na Hotmart.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="offer-monthly-price" className="mb-1 block text-xs font-semibold text-[#533827]">Preço mensal</label>
              <input
                id="offer-monthly-price"
                type="text"
                inputMode="decimal"
                className={`${input} w-full`}
                value={values.priceMonthly}
                placeholder="67,00"
                onChange={(event) => update("priceMonthly", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                {monthlyCents > 0
                  ? `Aparece como ${formatBRL(monthlyCents)} na página.`
                  : "Vazio usa o padrão do código: R$ 67."}
              </p>
            </div>
            <div>
              <label htmlFor="offer-annual-price" className="mb-1 block text-xs font-semibold text-[#533827]">Preço anual</label>
              <input
                id="offer-annual-price"
                type="text"
                inputMode="decimal"
                className={`${input} w-full`}
                value={values.priceAnnual}
                placeholder="597,00"
                onChange={(event) => update("priceAnnual", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                {annualCents > 0
                  ? `Equivale a ${formatBRL(monthlyFromAnnual(annualCents), { decimals: 2 })} por mês.`
                  : "Vazio usa o padrão do código: R$ 597."}
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3">
            <div>
              <label htmlFor="offer-monthly-url" className="mb-1 block text-xs font-semibold text-[#533827]">Link do plano mensal</label>
              <input
                id="offer-monthly-url"
                type="url"
                className={`${input} w-full`}
                value={values.checkoutMonthlyUrl}
                placeholder="https://pay.hotmart.com/..."
                onChange={(event) => update("checkoutMonthlyUrl", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="offer-annual-url" className="mb-1 block text-xs font-semibold text-[#533827]">Link do plano anual</label>
              <input
                id="offer-annual-url"
                type="url"
                className={`${input} w-full`}
                value={values.checkoutAnnualUrl}
                placeholder="https://pay.hotmart.com/..."
                onChange={(event) => update("checkoutAnnualUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Vazio usa o link do mensal, para nenhum botão ficar sem destino.
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3">
            <div>
              <label htmlFor="offer-affiliate-url" className="mb-1 block text-xs font-semibold text-[#533827]">Link do programa de afiliados</label>
              <input
                id="offer-affiliate-url"
                type="url"
                className={`${input} w-full`}
                value={values.affiliateUrl}
                placeholder="https://app.hotmart.com/..."
                onChange={(event) => update("affiliateUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Usado no botão da página /afiliados. Vazio mostra o contato do suporte no lugar.
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="offer-affiliate-first" className="mb-1 block text-xs font-semibold text-[#533827]">Comissão na 1ª cobrança</label>
              <input
                id="offer-affiliate-first"
                type="number"
                min={0}
                max={100}
                step={1}
                className={`${input} w-full`}
                value={values.affiliateFirstPercent}
                onChange={(event) => update("affiliateFirstPercent", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="offer-affiliate-recurring" className="mb-1 block text-xs font-semibold text-[#533827]">Comissão nas renovações</label>
              <input
                id="offer-affiliate-recurring"
                type="number"
                min={0}
                max={100}
                step={1}
                className={`${input} w-full`}
                value={values.affiliateRecurringPercent}
                onChange={(event) => update("affiliateRecurringPercent", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="offer-affiliate-annual" className="mb-1 block text-xs font-semibold text-[#533827]">Comissão no anual</label>
              <input
                id="offer-affiliate-annual"
                type="number"
                min={0}
                max={100}
                step={1}
                className={`${input} w-full`}
                value={values.affiliateAnnualPercent}
                onChange={(event) => update("affiliateAnnualPercent", event.target.value)}
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-[#533827]/65">
            Percentuais apenas informativos no site. Mantenha iguais aos configurados no Programa de
            Afiliados da Hotmart.
          </p>
        </div>

        <div className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-4">
          <h3 className="font-heading text-sm font-bold text-[#533827]">Configurações do sistema</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[#533827]/75">
            Aplicadas na hora, sem novo build na VPS. Campos vazios usam a variável de ambiente
            correspondente; a chave privada VAPID continua apenas no servidor.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="system-site-url" className="mb-1 block text-xs font-semibold text-[#533827]">URL pública do site</label>
              <input
                id="system-site-url"
                type="url"
                className={`${input} w-full`}
                value={values.siteUrl}
                placeholder="https://app.clubedopet.com.br"
                onChange={(event) => update("siteUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Usada em metadados, sitemap, robots e links absolutos.</p>
            </div>
            <div>
              <label htmlFor="system-store-url" className="mb-1 block text-xs font-semibold text-[#533827]">URL da loja</label>
              <input
                id="system-store-url"
                type="url"
                className={`${input} w-full`}
                value={values.storeUrl}
                placeholder="https://atelienopet.com.br"
                onChange={(event) => update("storeUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Fallback de compra e link do rodapé.</p>
            </div>
            <div>
              <label htmlFor="system-alert-email" className="mb-1 block text-xs font-semibold text-[#533827]">E-mail de alertas operacionais</label>
              <input
                id="system-alert-email"
                type="email"
                className={`${input} w-full`}
                value={values.alertEmail}
                placeholder="equipe@seudominio.com.br"
                onChange={(event) => update("alertEmail", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="system-retention" className="mb-1 block text-xs font-semibold text-[#533827]">Retenção de localizações (dias)</label>
              <input
                id="system-retention"
                type="number"
                min={1}
                max={3650}
                step={1}
                className={`${input} w-full`}
                value={values.sightingRetentionDays}
                onChange={(event) => update("sightingRetentionDays", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Usada pelo script de limpeza de dados.</p>
            </div>
            <div>
              <label htmlFor="system-vapid-public" className="mb-1 block text-xs font-semibold text-[#533827]">Chave pública VAPID</label>
              <input
                id="system-vapid-public"
                type="text"
                className={`${input} w-full`}
                value={values.vapidPublicKey}
                placeholder="BEl62iUYgUivxIkv69yViEuiBIa..."
                onChange={(event) => update("vapidPublicKey", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="system-vapid-subject" className="mb-1 block text-xs font-semibold text-[#533827]">Assunto VAPID</label>
              <input
                id="system-vapid-subject"
                type="text"
                className={`${input} w-full`}
                value={values.vapidSubject}
                placeholder="mailto:contato@seudominio.com.br"
                onChange={(event) => update("vapidSubject", event.target.value)}
              />
            </div>
          </div>

          <label className="mt-3 flex items-start gap-2 text-sm text-[#533827]">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={values.requirePaidSubscription}
              onChange={(event) => update("requirePaidSubscription", event.target.checked)}
            />
            <span>
              Exigir assinatura ativa para liberar o acesso ao clube.
              <span className="block text-[11px] text-[#533827]/65">
                Quando desligado, contas sem assinatura continuam com acesso pelo cadastro existente.
              </span>
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="club-button club-button-primary" disabled={saving}>
            {saving ? "Salvando…" : "Salvar alterações"}
          </button>
          <button type="button" className="club-button club-button-secondary" disabled={saving}
            onClick={() => setValues(formFromLegalSettings(data.settings))}>
            Descartar alterações
          </button>
          {data.settings.updatedAt && (
            <p className="text-xs text-[#533827]/70">
              Última alteração em {formatTime.format(new Date(data.settings.updatedAt))}
              {data.settings.updatedBy ? ` por ${data.settings.updatedBy}` : ""}.
            </p>
          )}
        </div>
      </form>

      <nav aria-label="Pré-visualizar páginas" className="mt-4 flex flex-wrap gap-3 border-t border-[#533827]/10 pt-3 text-sm">
        {legalPreviewLinks.map((link) => (
          <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer"
            className="font-semibold text-[#934620] underline">
            {link.label}
          </a>
        ))}
      </nav>
    </section>
  );
}

function Dashboard({ adminEmail }: { adminEmail: string }) {
  const [section, setSection] = useState<AdminSection>("visao");
  const [overview, setOverview] = useState<OverviewData>();
  const [users, setUsers] = useState<UserPage>();
  const [billing, setBilling] = useState<BillingData>();
  const [audit, setAudit] = useState<AuditData>();
  const [legal, setLegal] = useState<LegalDocuments>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const [userToDelete, setUserToDelete] = useState<AdminUser>();
  const [detailUser, setDetailUser] = useState<AdminUser>();
  const [inviteTarget, setInviteTarget] = useState<"new" | AdminUser>();
  const [runResult, setRunResult] = useState<ReminderRunInfo>();
  const [emailStatus, setEmailStatus] = useState("");

  const [userSearch, setUserSearch] = useState("");
  const [userAccess, setUserAccess] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [withoutPets, setWithoutPets] = useState(false);
  const [withoutPush, setWithoutPush] = useState(false);
  const [userPage, setUserPage] = useState(1);

  const [billingSearch, setBillingSearch] = useState("");
  const [billingStatus, setBillingStatus] = useState("");
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [billingPage, setBillingPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const userParams = new URLSearchParams({ page: String(userPage) });
      if (userSearch) userParams.set("q", userSearch);
      if (userAccess) userParams.set("access", userAccess);
      if (needsPassword) userParams.set("needsPassword", "1");
      if (withoutPets) userParams.set("hasPets", "0");
      if (withoutPush) userParams.set("hasPush", "0");

      const billingParams = new URLSearchParams({ page: String(billingPage) });
      if (billingSearch) billingParams.set("q", billingSearch);
      if (billingStatus) billingParams.set("status", billingStatus);
      if (expiringOnly) billingParams.set("expiring", "1");

      const [overviewData, userPageData, billingData, auditData, legalData] = await Promise.all([
        requestJson<OverviewData>("/api/admin/overview", { cache: "no-store", signal }),
        requestJson<UserPage>(`/api/admin/users?${userParams}`, { cache: "no-store", signal }),
        requestJson<BillingData>(`/api/admin/billing?${billingParams}`, { cache: "no-store", signal }),
        requestJson<AuditData>(`/api/admin/audit?page=${auditPage}`, { cache: "no-store", signal }),
        requestJson<LegalDocuments>("/api/admin/legal", { cache: "no-store", signal }),
      ]);
      if (signal?.aborted) return;
      setOverview(overviewData);
      setUsers(userPageData);
      setBilling(billingData);
      setAudit(auditData);
      setLegal(legalData);
    } catch (failure) {
      if (!signal?.aborted) setError(failure instanceof Error ? failure.message : "Falha ao carregar o painel.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [userPage, userSearch, userAccess, needsPassword, withoutPets, withoutPush, billingPage, billingSearch, billingStatus, expiringOnly, auditPage]);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  async function updateAccess(id: string, accessOverride: string) {
    setBusy(id);
    try {
      await requestJson(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessOverride }),
      });
      await refresh();
      notify.success("Acesso atualizado.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setBusy("");
    }
  }

  async function linkSubscription(id: string, email: string) {
    setBusy(id);
    try {
      await requestJson(`/api/admin/billing/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
      });
      await refresh();
      notify.success("Conta vinculada à assinatura.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao vincular.");
    } finally {
      setBusy("");
    }
  }

  async function unlinkSubscription(id: string) {
    if (
      !(await confirmAction({
        title: "Desvincular assinatura?",
        description: "A assinatura deixará de liberar o acesso desta conta.",
        confirmLabel: "Desvincular",
        tone: "danger",
      }))
    ) return;
    setBusy(id);
    try {
      await requestJson(`/api/admin/billing/${encodeURIComponent(id)}`, { method: "DELETE" });
      await refresh();
      notify.success("Assinatura desvinculada.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao desvincular.");
    } finally {
      setBusy("");
    }
  }

  async function runReminders() {
    setBusy("reminders");
    setRunResult(undefined);
    try {
      const result = await requestJson<ReminderRunInfo>("/api/admin/reminders/run", { method: "POST" });
      setRunResult(result);
      await refresh();
      if (result.ok) notify.success(`${result.checked} lembretes verificados, ${result.sentNotifications} envios.`);
      else notify.error(result.error || "A verificação falhou.");
    } catch (failure) {
      await refresh();
      notify.error(failure instanceof Error ? failure.message : "Não foi possível executar a verificação.");
    } finally {
      setBusy("");
    }
  }

  async function testEmail() {
    setBusy("email");
    setEmailStatus("");
    try {
      const result = await requestJson<{ to: string }>("/api/admin/email-test", { method: "POST" });
      setEmailStatus(`E-mail de teste enviado para ${result.to}. Confira a caixa de entrada e o spam.`);
      notify.success("E-mail de teste enviado.");
    } catch (failure) {
      setEmailStatus("");
      notify.error(failure instanceof Error ? failure.message : "Não foi possível enviar o e-mail de teste.");
    } finally {
      setBusy("");
    }
  }

  async function signOut() {
    try {
      await requestJson("/api/admin/session", { method: "DELETE" });
      window.location.reload();
    } catch {
      notify.error("Não foi possível sair do painel. Tente novamente.");
    }
  }

  const tabs = [
    { id: "visao", label: "Visão geral", icon: LayoutDashboard },
    { id: "usuarios", label: "Usuários", icon: Users, badge: overview?.users.withoutPassword },
    { id: "assinaturas", label: "Assinaturas", icon: CreditCard, alert: Boolean(overview?.subscriptions.expiringSoon || overview?.subscriptions.pendingOrExpired) },
    { id: "documentos", label: "Documentos legais", icon: ScrollText, badge: legal?.missingFields.length },
    { id: "operacoes", label: "Operações", icon: Activity, badge: overview?.reminders.overdue },
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold">Administração</h1>
          <p className="break-words text-sm text-[#533827]/80">{adminEmail}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="club-button club-button-secondary" disabled={loading || Boolean(busy)} onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" /> Atualizar
          </button>
          <button type="button" className="club-button club-button-secondary" onClick={() => void signOut()}>
            <LogOut aria-hidden="true" className="h-4 w-4" /> Sair
          </button>
        </div>
      </header>

      <SectionTabs idPrefix="admin" ariaLabel="Seções da administração" tabs={tabs} activeId={section}
        onChange={(id) => setSection(id as AdminSection)} />

      {error && <p role="alert" className="rounded-xl bg-white p-3 text-sm text-[#934620] shadow-xs">{error}</p>}
      {loading && !overview && <p role="status" className="text-sm">Carregando o painel…</p>}

      <div role="tabpanel" id="admin-panel-visao" aria-labelledby="admin-tab-visao" hidden={section !== "visao"} className="space-y-4">
        {overview && (
          <>
            <section aria-labelledby="overview-metrics-heading">
              <h2 id="overview-metrics-heading" className="sr-only">Indicadores</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <KpiCard label="Usuários" value={overview.users.total} hint={`${overview.users.newLast30Days} novos em 30 dias`} icon={Users} />
                <KpiCard label="Assinaturas ativas" value={overview.subscriptions.active} hint={`${overview.subscriptions.expiringSoon} vencem em 7 dias`} icon={CreditCard} tone={overview.subscriptions.expiringSoon ? "attention" : "good"} />
                <KpiCard label="Pets" value={overview.pets.total} hint={`${overview.pets.lost} em modo perdido`} icon={PawPrint} tone={overview.pets.lost ? "attention" : "default"} />
                <KpiCard label="Lembretes pendentes" value={overview.reminders.pending} hint={`${overview.reminders.overdue} atrasados`} icon={BellRing} tone={overview.reminders.overdue ? "attention" : "default"} />
                <KpiCard label="Dispositivos push" value={overview.pushDevices} hint={`${overview.reminders.withoutPush} lembretes sem push`} icon={MonitorSmartphone} />
                <KpiCard label="Sessões ativas" value={overview.activeSessions} icon={History} />
              </div>
            </section>

            <section className={panel} aria-labelledby="overview-alerts-heading">
              <h2 id="overview-alerts-heading" className="font-heading text-lg font-bold">Pontos de atenção</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {overview.subscriptions.expiringSoon > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DF8A58]/40 bg-[#F8ECE3]/70 p-3">
                    <AlertTriangle aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.subscriptions.expiringSoon} assinatura(s) vencem nos próximos 7 dias.</span>
                    <button type="button" className="font-semibold text-[#934620] underline" onClick={() => { setExpiringOnly(true); setBillingStatus(""); setBillingPage(1); setSection("assinaturas"); }}>Ver assinaturas</button>
                  </li>
                )}
                {overview.reminders.overdue > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C86432]/30 bg-[#F8ECE3]/70 p-3">
                    <BellRing aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.reminders.overdue} lembrete(s) de saúde atrasados.</span>
                    <button type="button" className="font-semibold text-[#934620] underline" onClick={() => setSection("operacoes")}>Ver lembretes</button>
                  </li>
                )}
                {overview.reminders.withoutPush > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#533827]/15 bg-[#FAF7F2] p-3">
                    <MonitorSmartphone aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.reminders.withoutPush} lembrete(s) pertencem a contas sem dispositivo de notificação.</span>
                    <button type="button" className="font-semibold text-[#934620] underline" onClick={() => { setWithoutPush(true); setNeedsPassword(false); setWithoutPets(false); setUserAccess(""); setUserPage(1); setSection("usuarios"); }}>Ver usuários</button>
                  </li>
                )}
                {overview.users.withoutPassword > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#533827]/15 bg-[#FAF7F2] p-3">
                    <KeyRound aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.users.withoutPassword} conta(s) ainda sem senha pessoal.</span>
                    <button type="button" className="font-semibold text-[#934620] underline" onClick={() => { setNeedsPassword(true); setWithoutPush(false); setWithoutPets(false); setUserAccess(""); setUserPage(1); setSection("usuarios"); }}>Ver usuários</button>
                  </li>
                )}
                {overview.subscriptions.pendingOrExpired > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#533827]/15 bg-[#FAF7F2] p-3">
                    <CreditCard aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.subscriptions.pendingOrExpired} assinatura(s) pendentes ou vencidas.</span>
                    <button type="button" className="font-semibold text-[#934620] underline" onClick={() => { setBillingStatus("pending"); setExpiringOnly(false); setBillingPage(1); setSection("assinaturas"); }}>Ver assinaturas</button>
                  </li>
                )}
                {overview.pets.lost > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C86432]/30 bg-[#F8ECE3]/70 p-3">
                    <PawPrint aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.pets.lost} pet(s) em modo perdido com página pública ativa.</span>
                  </li>
                )}
                {overview.subscriptions.expiringSoon === 0 && overview.reminders.overdue === 0 && overview.reminders.withoutPush === 0 &&
                  overview.users.withoutPassword === 0 && overview.subscriptions.pendingOrExpired === 0 && overview.pets.lost === 0 && (
                  <li className="flex items-center gap-2 rounded-xl border border-[#8C9A76]/30 bg-[#8C9A76]/10 p-3">
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-[#4d6840]" />
                    Nenhum alerta crítico no momento.
                  </li>
                )}
              </ul>
            </section>

            <section className={panel} aria-labelledby="overview-activity-heading">
              <h2 id="overview-activity-heading" className="font-heading text-lg font-bold">Últimas atividades</h2>
              <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-semibold">Última notificação da Hotmart</dt>
                  <dd className="text-[#533827]/80">
                    {overview.lastEvent ? `${overview.lastEvent.type} em ${formatTime.format(new Date(overview.lastEvent.receivedAt))}` : "Nenhuma notificação registrada."}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Última verificação de lembretes</dt>
                  <dd className="text-[#533827]/80">
                    {overview.lastRun
                      ? `${formatTime.format(new Date(overview.lastRun.startedAt))} · ${overview.lastRun.checked} verificados, ${overview.lastRun.sentNotifications} envios${overview.lastRun.ok ? "" : " (falhou)"}`
                      : "Nenhuma execução registrada."}
                  </dd>
                </div>
              </dl>
            </section>
          </>
        )}
      </div>

      <div role="tabpanel" id="admin-panel-usuarios" aria-labelledby="admin-tab-usuarios" hidden={section !== "usuarios"} className="space-y-4">
        <section className={`${panel} space-y-4`} aria-labelledby="admin-users-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="admin-users-heading" className="font-heading text-xl font-bold">Usuários</h2>
            <div className="flex flex-wrap gap-2">
              <a href="/api/admin/users/export" className="club-button club-button-secondary" download>
                <Download aria-hidden="true" className="h-4 w-4" /> Exportar CSV
              </a>
              <button type="button" className="club-button club-button-primary" disabled={Boolean(busy)} onClick={() => setInviteTarget("new")}>
                <UserPlus aria-hidden="true" className="h-4 w-4" /> Cadastrar sem assinatura
              </button>
            </div>
          </div>

          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setUserPage(1); }}>
            <div className="min-w-48 flex-1">
              <label htmlFor="admin-user-search" className="block text-xs font-semibold">Nome ou e-mail</label>
              <input id="admin-user-search" className={`${input} w-full`} placeholder="Buscar usuário" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} />
            </div>
            <div>
              <label htmlFor="admin-user-access" className="block text-xs font-semibold">Acesso</label>
              <select id="admin-user-access" className={input} value={userAccess} onChange={(event) => { setUserAccess(event.target.value); setUserPage(1); }}>
                <option value="">Todos</option>
                <option value="automatic">Automático</option>
                <option value="allowed">Liberado manualmente</option>
                <option value="blocked">Suspenso</option>
              </select>
            </div>
            <button type="submit" className="club-button club-button-secondary" disabled={loading}>
              <Search aria-hidden="true" className="h-4 w-4" /> Buscar
            </button>
          </form>

          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={needsPassword} onChange={(event) => { setNeedsPassword(event.target.checked); setUserPage(1); }} />
              Sem senha
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={withoutPets} onChange={(event) => { setWithoutPets(event.target.checked); setUserPage(1); }} />
              Sem pets
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={withoutPush} onChange={(event) => { setWithoutPush(event.target.checked); setUserPage(1); }} />
              Sem notificações
            </label>
          </div>

          {users && (
            <>
              {users.users.length === 0 && <p className="text-sm">Nenhum usuário encontrado.</p>}
              <ul className="divide-y divide-[#533827]/10">
                {users.users.map((user) => (
                  <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 break-words">
                      <p className="font-semibold">{user.nome}</p>
                      <p className="text-sm">{user.email}</p>
                      <p className="text-xs text-[#533827]/75">
                        {user.membership.label} · {user.petsCount} pet(s) · {user.pushDevices} dispositivo(s) push
                        {user.needsPassword && <span className="ml-1 rounded-full bg-[#F8ECE3] px-2 py-0.5 text-[10px] font-bold text-[#934620]">SEM SENHA</span>}
                      </p>
                      <p className="text-xs text-[#533827]/70">
                        Cadastro em {formatDate.format(new Date(user.createdAt))} · Último acesso: {user.lastAccessAt ? formatTime.format(new Date(user.lastAccessAt)) : "nunca"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Acesso de ${user.nome}`}
                        className={input}
                        disabled={Boolean(busy) || loading}
                        value={user.accessOverride}
                        onChange={(event) => void updateAccess(user.id, event.target.value)}
                      >
                        {Object.entries(overrideLabels).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
                      </select>
                      <button type="button" className="club-button club-button-secondary" disabled={Boolean(busy) || loading} onClick={() => setDetailUser(user)}>
                        Detalhes <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button type="button" className="club-button club-button-secondary" aria-label={`Enviar código de acesso para ${user.nome}`} disabled={Boolean(busy) || loading} onClick={() => setInviteTarget(user)}>
                        <KeyRound aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button type="button" className="club-button club-button-secondary text-[#934620]" aria-label={`Excluir usuário ${user.nome}`} disabled={Boolean(busy) || loading} onClick={() => setUserToDelete(user)}>
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination pagination={users} label="Paginação de usuários" disabled={loading || Boolean(busy)}
                itemCountLabel={`${users.total} ${users.total === 1 ? "usuário" : "usuários"}`}
                onPageChange={setUserPage} />
            </>
          )}
        </section>
      </div>

      <div role="tabpanel" id="admin-panel-assinaturas" aria-labelledby="admin-tab-assinaturas" hidden={section !== "assinaturas"} className="space-y-4">
        {billing && (
          <section className={panel} aria-labelledby="admin-hotmart-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="admin-hotmart-heading" className="font-heading text-xl font-bold">Hotmart</h2>
              <a href="/api/admin/billing/export" className="club-button club-button-secondary" download>
                <Download aria-hidden="true" className="h-4 w-4" /> Exportar CSV
              </a>
            </div>
            <p className="mt-2 text-sm">{billing.configured ? "Hottok e produto configurados." : "Preencha o Hottok e o ID do produto da Hotmart no .env."}</p>
            <div className="mt-3">
              <CopyField label="URL para cadastrar na Hotmart" value={origin + billing.webhookPath} />
            </div>
            <p className="mt-2 text-sm text-[#533827]/80">Use o domínio público HTTPS do app para receber notificações.</p>
            <p className="mt-1 text-sm text-[#533827]/80">
              {billing.lastEvent ? `Última notificação registrada em ${formatTime.format(new Date(billing.lastEvent.receivedAt))}.` : "Aguardando a primeira notificação verificada."}
            </p>
          </section>
        )}

        <section className={`${panel} space-y-4`} aria-labelledby="admin-subscriptions-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="admin-subscriptions-heading" className="font-heading text-xl font-bold">Assinaturas</h2>
            {billing && (
              <p className="text-sm text-[#533827]/80">
                {billing.counts.active} ativas · {billing.counts.expiring} vencendo · {billing.counts.pending} pendentes · {billing.counts.canceled} canceladas · {billing.counts.refunded} estornadas
              </p>
            )}
          </div>

          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setBillingPage(1); }}>
            <div className="min-w-48 flex-1">
              <label htmlFor="admin-billing-search" className="block text-xs font-semibold">E-mail da assinatura</label>
              <input id="admin-billing-search" className={input} placeholder="Buscar e-mail" value={billingSearch} onChange={(event) => setBillingSearch(event.target.value)} />
            </div>
            <div>
              <label htmlFor="admin-billing-status" className="block text-xs font-semibold">Status</label>
              <select id="admin-billing-status" className={input} value={billingStatus} onChange={(event) => { setBillingStatus(event.target.value); setBillingPage(1); }}>
                <option value="">Todos</option>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={expiringOnly} onChange={(event) => { setExpiringOnly(event.target.checked); setBillingPage(1); }} />
              Vencem em 7 dias
            </label>
            <button type="submit" className="club-button club-button-secondary" disabled={loading}>
              <Search aria-hidden="true" className="h-4 w-4" /> Buscar
            </button>
          </form>

          {billing?.subscriptions.length === 0 && <p className="text-sm">Nenhuma assinatura encontrada.</p>}
          <ul className="divide-y divide-[#533827]/10">
            {billing?.subscriptions.map((subscription) => (
              <li className="grid gap-2 py-3 lg:grid-cols-2" key={subscription.id}>
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{subscription.email || "Assinatura sem conta vinculada"}</p>
                  <p className="text-sm text-[#533827]/80">
                    {statusLabels[subscription.status] ?? subscription.status}
                    {subscription.paidUntil && ` · Paga até ${formatDate.format(new Date(subscription.paidUntil))}`}
                  </p>
                  <p className="text-xs text-[#533827]/70">
                    Hotmart: {subscription.providerStatus}
                    {subscription.paymentStatus && ` · pagamento ${subscription.paymentStatus}`}
                    {subscription.paymentPeriodAt && ` · período ${formatDate.format(new Date(subscription.paymentPeriodAt))}`}
                  </p>
                  <p className="text-xs break-all text-[#533827]/60">{subscription.id.replace(/^hotmart:/, "")}</p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <form className="flex flex-wrap gap-2" onSubmit={(event) => {
                    event.preventDefault();
                    const email = String(new FormData(event.currentTarget).get("email"));
                    void linkSubscription(subscription.id, email);
                  }}>
                    <input name="email" type="email" required aria-label="E-mail da conta para vincular" placeholder="E-mail da conta no Clube" className={`${input} flex-1`} />
                    <button type="submit" disabled={Boolean(busy) || loading} className="club-button club-button-secondary">Vincular</button>
                  </form>
                  {subscription.email && (
                    <button type="button" className="club-button club-button-secondary text-[#934620]" disabled={Boolean(busy) || loading} onClick={() => void unlinkSubscription(subscription.id)}>
                      Desvincular
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {billing && (
            <Pagination pagination={billing} label="Paginação de assinaturas" disabled={loading || Boolean(busy)}
              itemCountLabel={`${billing.total} ${billing.total === 1 ? "assinatura" : "assinaturas"}`}
              onPageChange={setBillingPage} />
          )}
        </section>
      </div>

      <div role="tabpanel" id="admin-panel-operacoes" aria-labelledby="admin-tab-operacoes" hidden={section !== "operacoes"} className="space-y-4">
        <section className={panel} aria-labelledby="admin-reminders-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="admin-reminders-heading" className="font-heading text-xl font-bold">Verificação de lembretes</h2>
            <button type="button" className="club-button club-button-primary" disabled={Boolean(busy) || loading} onClick={() => void runReminders()}>
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              {busy === "reminders" ? "Executando…" : "Executar agora"}
            </button>
          </div>
          <p className="mt-2 text-sm text-[#533827]/80">
            O cron continua executando automaticamente. Use este botão para conferir a fila ou reenviar os avisos pendentes.
          </p>
          {overview?.lastRun ? (
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs font-semibold text-[#533827]/75">Execução</dt><dd>{formatTime.format(new Date(overview.lastRun.startedAt))}</dd></div>
              <div><dt className="text-xs font-semibold text-[#533827]/75">Origem</dt><dd>{overview.lastRun.trigger === "admin" ? "Painel" : "Cron"}</dd></div>
              <div><dt className="text-xs font-semibold text-[#533827]/75">Verificados</dt><dd>{overview.lastRun.checked} ({overview.lastRun.eligible} elegíveis)</dd></div>
              <div><dt className="text-xs font-semibold text-[#533827]/75">Envios</dt><dd>{overview.lastRun.sentNotifications} · {overview.lastRun.failedSubscriptions} falhas</dd></div>
              <div><dt className="text-xs font-semibold text-[#533827]/75">Status</dt><dd className={overview.lastRun.ok ? "text-[#4d6840]" : "text-[#934620]"}>{overview.lastRun.ok ? "Concluída" : "Falhou"}</dd></div>
              <div className="col-span-2 sm:col-span-3"><dt className="text-xs font-semibold text-[#533827]/75">Detalhe</dt><dd className="break-words">{overview.lastRun.error || "Sem erros."}</dd></div>
            </dl>
          ) : <p className="mt-2 text-sm">Nenhuma execução registrada ainda.</p>}
          {runResult && (
            <p role="status" className="mt-3 rounded-xl bg-[#F8ECE3] p-3 text-sm">
              Resultado: {runResult.checked} verificados, {runResult.eligible} elegíveis, {runResult.sentNotifications} envios, {runResult.failedSubscriptions} falhas.
            </p>
          )}
        </section>

        <section className={panel} aria-labelledby="admin-email-heading">
          <h2 id="admin-email-heading" className="flex items-center gap-2 font-heading text-xl font-bold">
            <Mail aria-hidden="true" className="h-5 w-5 text-[#934620]" />
            Entrega de e-mail
          </h2>
          <p className="mt-1 text-sm text-[#533827]/80">
            Envie um teste para o e-mail administrativo. Se ele não chegar na caixa de entrada, confira o domínio
            verificado no Resend, os registros SPF, DKIM e DMARC e a pasta de spam do destinatário.
          </p>
          <button type="button" className="club-button club-button-secondary mt-3" disabled={Boolean(busy) || loading} onClick={() => void testEmail()}>
            <Mail aria-hidden="true" className="h-4 w-4" />
            {busy === "email" ? "Enviando…" : "Enviar e-mail de teste"}
          </button>
          {emailStatus && <p role="status" className="mt-2 rounded-xl bg-[#F8ECE3] p-3 text-sm">{emailStatus}</p>}
        </section>

        <section className={panel} aria-labelledby="admin-audit-heading">
          <h2 id="admin-audit-heading" className="font-heading text-xl font-bold">Auditoria</h2>
          <p className="mt-1 text-sm text-[#533827]/75">Ações sensíveis registradas pelas contas administrativas.</p>
          {audit && (
            <>
              {audit.logs.length === 0 && <p className="mt-2 text-sm">Nenhuma ação registrada.</p>}
              <ul className="mt-2 divide-y divide-[#533827]/10">
                {audit.logs.map((entry) => (
                  <li key={entry.id} className="py-3 text-sm">
                    <p className="font-semibold">{auditLabels[entry.action] ?? entry.action}</p>
                    <p className="break-words text-[#533827]/85">{entry.summary}</p>
                    <p className="mt-0.5 text-xs text-[#533827]/65">{entry.adminEmail} · {formatTime.format(new Date(entry.createdAt))}</p>
                  </li>
                ))}
              </ul>
              <Pagination pagination={audit} label="Paginação da auditoria" disabled={loading}
                itemCountLabel={`${audit.total} ${audit.total === 1 ? "registro" : "registros"}`}
                onPageChange={setAuditPage} />
            </>
          )}
        </section>
      </div>

      <div role="tabpanel" id="admin-panel-documentos" aria-labelledby="admin-tab-documentos" hidden={section !== "documentos"} className="space-y-4">
        {legal
          ? <LegalDocumentsCard data={legal} onSaved={setLegal} />
          : <p role="status" className="text-sm">Carregando documentos legais…</p>}
      </div>

      {inviteTarget && (
        <InviteUserDialog target={inviteTarget === "new" ? undefined : inviteTarget} onClose={() => setInviteTarget(undefined)}
          onCreated={(email) => {
            setUserSearch(email);
            setUserAccess("");
            setNeedsPassword(false);
            setWithoutPets(false);
            setWithoutPush(false);
            setUserPage(1);
          }} />
      )}
      {detailUser && (
        <UserDetailDialog user={detailUser} onClose={() => setDetailUser(undefined)} onChanged={refresh} />
      )}
      {userToDelete && (
        <DeleteUserDialog user={userToDelete} onCancel={() => setUserToDelete(undefined)}
          onDeleted={async () => {
            await refresh();
            setUserToDelete(undefined);
            notify.success("Usuário excluído.");
          }} />
      )}
    </main>
  );
}

export default function AdminPanel({ adminEmail, configured }: { adminEmail?: string; configured: boolean }) {
  return adminEmail ? <Dashboard adminEmail={adminEmail} /> : <AdminLogin configured={configured} />;
}
