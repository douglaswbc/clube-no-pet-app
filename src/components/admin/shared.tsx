"use client";

import { useState } from "react";
import { Copy, Users } from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import type { AdminPagination } from "@/lib/admin-pagination";

export const input = "min-h-11 min-w-0 rounded-xl border border-[#533827]/20 bg-white px-3 text-sm";
export const panel = "rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";
export const overrideLabels: Record<string, string> = {
  automatic: "Automático",
  allowed: "Liberado manualmente",
  blocked: "Suspenso",
};
export const statusLabels: Record<string, string> = {
  active: "Ativa",
  pending: "Pendente",
  canceled: "Cancelada",
  past_due: "Pausada",
  refunded: "Estornada",
};
export const auditLabels: Record<string, string> = {
  finance_exported: "Exportou relatório financeiro",
  plan_offer_availability: "Alterou disponibilidade da oferta",
  plan_duplicated: "Duplicou plano",
  plan_created: "Criou plano",
  plan_grant_revoked: "Revogou acesso promocional",
  plan_granted: "Concedeu acesso promocional",
  admin_enrollment_login: "Entrou para configurar segurança",
  admin_sessions_revoked: "Encerrou sessões administrativas",
  admin_recovery_used: "Usou código de recuperação",
  admin_recovery_rotated: "Substituiu códigos de recuperação",
  admin_password_changed: "Alterou senha administrativa",
  admin_mfa_enrolled: "Ativou segundo fator administrativo",
  admin_mfa_reset: "Redefiniu credenciais administrativas",
  admin_permissions_changed: "Alterou permissões administrativas",
  admin_created: "Criou administrador",
  login_failed: "Autenticação recusada",
  plan_updated: "Atualizou plano",
  plan_price_versioned: "Atualizou oferta",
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
  integration_credentials_updated: "Atualizou credenciais de integração",
  push_settings_updated: "Atualizou configurações de Web Push",
  tags_batch_created: "Criou lote de tags",
  tag_status_changed: "Alterou status de tag",
  tags_exported: "Exportou tags",
  product_created: "Criou produto",
  product_updated: "Atualizou produto",
};
export const formatDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
export const formatTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export interface AdminUser {
  planName?: string;
  planSource?: string;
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

export interface UserPage extends AdminPagination {
  plans: {id:string;name:string}[];
  users: AdminUser[];
}

export interface BillingSubscription {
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

export interface BillingData extends AdminPagination {
  configured: boolean;
  webhookPath: string;
  subscriptions: BillingSubscription[];
  counts: { total: number; active: number; expiring: number; pending: number; canceled: number; refunded: number };
  lastEvent: { type: string; receivedAt: string } | null;
}

export interface ReminderRunInfo {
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

export interface OverviewData {
  generatedAt: string;
  users: { total: number; newLast30Days: number; withoutPassword: number; manualAllowed: number; blocked: number };
  subscriptions: { active: number; expiringSoon: number; pendingOrExpired: number; canceled: number; refunded: number };
  pets: { total: number; lost: number };
  reminders: { pending: number; overdue: number; nextSevenDays: number; withoutPush: number };
  pushDevices: number;
  activeSessions: number;
  lastEvent: { type: string; receivedAt: string } | null;
  lastRun: ReminderRunInfo | null;
  billingConfigured: boolean;
  webhookPath: string;
}

export interface AuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AuditData extends AdminPagination {
  logs: AuditEntry[];
}

export type LegalField = "companyName" | "cnpj" | "address" | "supportEmail" | "dpoEmail" | "jurisdiction";

export interface LegalSettingsResponse extends Record<LegalField, string> {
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
  attributionRetentionDays: number;
  whatsappCostCents: number;
  whatsappMonthlyBudgetCents: number;
  updatedAt: string | null;
  updatedBy: string;
}

export interface LegalFormValues extends Record<LegalField, string> {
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
  attributionRetentionDays: string;
  whatsappCost: string;
  whatsappMonthlyBudget: string;
}

export interface LegalDocuments {
  settings: LegalSettingsResponse;
  missingFields: LegalField[];
}

export const legalFieldLabels: Record<LegalField, string> = {
  companyName: "razão social",
  cnpj: "CNPJ",
  address: "endereço",
  supportEmail: "e-mail de suporte",
  dpoEmail: "e-mail do encarregado",
  jurisdiction: "cidade/UF do foro",
};

export const legalPreviewLinks = [
  { href: "/", label: "Página de vendas" },
  { href: "/afiliados", label: "Programa de afiliados" },
  { href: "/legal/termos", label: "Termos de Uso" },
  { href: "/legal/privacidade", label: "Política de Privacidade" },
  { href: "/legal/reembolso", label: "Cancelamento e reembolso" },
];

export interface UserDetail {
  user: AdminUser & {
    accessOverride: string;
    termsAcceptedAt: string | null;
    termsVersion: string;
    emailVerifiedAt: string | null;
  };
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

export interface CodeResult {
  email?: string;
  setupCode?: string;
  expiresAt?: string;
  sent?: boolean;
}

export type AdminSection = "visao" | "usuarios" | "assinaturas" | "documentos" | "operacoes";

export async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Não foi possível concluir a solicitação.");
  return result as T;
}

export function Pagination({
  pagination,
  itemCountLabel,
  label,
  disabled,
  onPageChange,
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
      <PaginationControls
        page={pagination.page}
        totalPages={pagination.totalPages}
        label={label}
        disabled={disabled}
        onPageChange={onPageChange}
      />
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: typeof Users;
  tone?: "default" | "attention" | "good";
}) {
  const toneClass =
    tone === "attention"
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

export function CopyField({ label, value }: { label: string; value: string }) {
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
      {status && (
        <p role="status" className="mt-1 text-xs">
          {status}
        </p>
      )}
    </div>
  );
}
