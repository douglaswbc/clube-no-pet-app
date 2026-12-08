"use client";

import { notify } from "@/lib/toast";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { KeyRound, LogOut, RefreshCw, Search, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import type { AdminPagination } from "@/lib/admin-pagination";

const input = "min-h-11 min-w-0 rounded-xl border border-[#533827]/20 bg-white px-3 text-sm";
const panel = "rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";
const overrideLabels = { automatic: "Automático", allowed: "Liberar acesso", blocked: "Suspender acesso" };
const statusLabels: Record<string, string> = {
  active: "Ativa", pending: "Pendente", canceled: "Cancelada", past_due: "Pausada", refunded: "Estornada",
};
const formatDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const formatTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

interface UserPage extends AdminPagination {
  users: {
    id: string;
    email: string;
    nome: string;
    createdAt: string;
    accessOverride: string;
    needsPassword: boolean;
    membership: { allowed: boolean; label: string };
  }[];
}

interface BillingData extends AdminPagination {
  configured: boolean;
  webhookPath: string;
  subscriptions: { id: string; email: string | null; status: string; paidUntil: string | null }[];
  lastEvent: { type: string; receivedAt: string } | null;
}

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

function InviteUserDialog({ target, onClose, onCreated }: {
  target?: UserPage["users"][number];
  onClose: () => void;
  onCreated: (email: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const [invite, setInvite] = useState<{ email: string; setupCode: string; expiresAt: string }>();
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
      const result = await requestJson<NonNullable<typeof invite>>(url, {
        method: "POST",
        ...(target ? {} : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nome: form.get("nome"), email: form.get("email") }),
        }),
      });
      setInvite(result);
      if (!target) onCreated(result.email);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível gerar o código.");
    } finally {
      setSaving(false);
    }
  }

  async function copyCode() {
    if (!invite) return;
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
        {target ? "Gerar novo código" : "Cadastrar sem assinatura"}
      </h2>
      {invite ? (
        <div className="mt-4 space-y-3">
          <p role="status" className="font-semibold">{target ? "Novo código gerado." : "Usuário cadastrado com acesso liberado."}</p>
          <p className="break-words text-sm">
            Entregue o código ao titular de <strong>{invite.email}</strong>. Para criar a senha, ele deve abrir
            <strong> Primeiro acesso</strong>, escolher <strong>Recebi um código do administrador</strong> e informar o mesmo e-mail.
          </p>
          <p className="text-sm">Válido até {formatTime.format(new Date(invite.expiresAt))}.</p>
          <label className="block text-sm font-semibold" htmlFor="admin-invite-code">Código individual</label>
          <div className="flex flex-wrap gap-2">
            <input id="admin-invite-code" className={`${input} flex-1 font-mono`} ref={codeField} value={invite.setupCode} readOnly />
            <button type="button" className="club-button club-button-secondary" onClick={() => void copyCode()}>Copiar código</button>
          </div>
          {copyStatus && <p role="status" className="text-sm">{copyStatus}</p>}
          <div className="flex justify-end">
            <button type="button" className="club-button club-button-primary" onClick={onClose}>Concluir</button>
          </div>
        </div>
      ) : (
        <form onSubmit={issue} className="mt-4 space-y-3">
          {target ? (
            <p className="break-words text-sm">O novo código substitui o anterior para <strong>{target.email}</strong>.</p>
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
              {saving ? "Salvando…" : target ? "Gerar código" : "Cadastrar usuário"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function DeleteUserDialog({ user, onCancel, onDeleted }: {
  user: UserPage["users"][number];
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
          </form>
        ) : <p className="text-sm">Configure as credenciais administrativas no servidor para ativar o painel.</p>}
        <a href="/" className="text-sm font-semibold text-[#934620] underline">Voltar ao Clube</a>
      </section>
    </main>
  );
}

function Dashboard({ adminEmail }: { adminEmail: string }) {
  const [query, setQuery] = useState({ text: "", page: 1 });
  const [billingPage, setBillingPage] = useState(1);
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<UserPage>();
  const [billing, setBilling] = useState<BillingData>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const [userToDelete, setUserToDelete] = useState<UserPage["users"][number]>();
  const [inviteTarget, setInviteTarget] = useState<"new" | UserPage["users"][number]>();
  const webhookInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q: query.text, page: String(query.page) });
      const [userPage, billingData] = await Promise.all([
        requestJson<UserPage>(`/api/admin/users?${params}`, { cache: "no-store", signal }),
        requestJson<BillingData>(`/api/admin/billing?page=${billingPage}`, { cache: "no-store", signal }),
      ]);
      if (signal?.aborted) return;
      setUsers(userPage);
      setBilling(billingData);
    } catch (failure) {
      if (!signal?.aborted) setError(failure instanceof Error ? failure.message : "Falha ao carregar o painel.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [query, billingPage]);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  async function update(url: string, body: Record<string, string>, id: string, message: string) {
    setBusy(id);
    setError("");
    try {
      await requestJson(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      await refresh();
      notify.success(message);
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao salvar.");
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

  async function copyWebhook() {
    const value = webhookInput.current?.value;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      notify.success("URL do webhook copiada.");
    } catch {
      webhookInput.current?.focus();
      webhookInput.current?.select();
      notify.info("URL selecionada para copiar.");
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold">Administração</h1>
          <p className="break-words text-sm text-[#533827]/80">{adminEmail}</p>
        </div>
        <button type="button" className="club-button club-button-secondary" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" className="h-4 w-4" /> Sair do painel
        </button>
      </header>

      {error && <p role="alert" className="rounded-xl bg-white p-3 text-sm text-[#934620]">{error}</p>}

      <section className={`${panel} space-y-3`} aria-labelledby="admin-billing-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="admin-billing-heading" className="font-heading text-xl font-bold">Hotmart</h2>
          <button type="button" className="club-button club-button-secondary" disabled={loading || Boolean(busy)} onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" /> Atualizar
          </button>
        </div>
        {billing && (
          <>
            <p className="text-sm">{billing.configured ? "Hottok e produto configurados." : "Preencha o Hottok e o ID do produto da Hotmart no .env."}</p>
            <label htmlFor="admin-webhook" className="block text-sm font-semibold">URL para cadastrar na Hotmart</label>
            <div className="flex flex-wrap gap-2">
              <input ref={webhookInput} id="admin-webhook" className={`${input} flex-1`} readOnly value={origin + billing.webhookPath} />
              <button type="button" className="club-button club-button-secondary" onClick={() => void copyWebhook()}>Copiar URL</button>
            </div>
            <p className="text-sm">Use o domínio público HTTPS do app para receber notificações.</p>
            <p className="text-sm text-[#533827]/80">
              {billing.lastEvent ? `Última notificação registrada em ${formatTime.format(new Date(billing.lastEvent.receivedAt))}.` : "Aguardando a primeira notificação verificada."}
            </p>
          </>
        )}
      </section>

      <section className={`${panel} space-y-4`} aria-labelledby="admin-users-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="admin-users-heading" className="font-heading text-xl font-bold">Usuários</h2>
          <div className="flex flex-wrap gap-2">
            <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setQuery({ text: search.trim(), page: 1 }); }}>
              <input aria-label="Nome ou e-mail do usuário" placeholder="Nome ou e-mail" className={input} value={search} onChange={(event) => setSearch(event.target.value)} />
              <button type="submit" className="club-button club-button-secondary" disabled={loading || Boolean(busy)}>
                <Search aria-hidden="true" className="h-4 w-4" /> Buscar
              </button>
            </form>
            <button type="button" className="club-button club-button-primary" disabled={Boolean(busy)} onClick={() => setInviteTarget("new")}>
              <UserPlus aria-hidden="true" className="h-4 w-4" /> Cadastrar sem assinatura
            </button>
          </div>
        </div>

        {loading && <p role="status" className="text-sm">Carregando o painel…</p>}
        {users && (
          <>
            {users.users.length === 0 && <p className="text-sm">Nenhum usuário encontrado.</p>}
            <ul className="divide-y divide-[#533827]/10">
              {users.users.map((user) => (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 break-words">
                    <p className="font-semibold">{user.nome}</p>
                    <p className="text-sm">{user.email}</p>
                    <p className="text-sm text-[#533827]/80">{user.membership.label} · Cadastro em {formatDate.format(new Date(user.createdAt))}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Acesso de ${user.nome}`}
                      className={input}
                      disabled={Boolean(busy) || loading}
                      value={user.accessOverride}
                      onChange={(event) => void update(`/api/admin/users/${encodeURIComponent(user.id)}`, { accessOverride: event.target.value }, user.id, "Acesso atualizado.")}
                    >
                      {Object.entries(overrideLabels).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
                    </select>
                    {user.needsPassword && user.accessOverride === "allowed" && (
                      <button type="button" className="club-button club-button-secondary"
                        aria-label={`Gerar novo código para ${user.nome}`} disabled={Boolean(busy) || loading} onClick={() => setInviteTarget(user)}>
                        <KeyRound aria-hidden="true" className="h-4 w-4" /> Gerar novo código
                      </button>
                    )}
                    <button type="button" className="club-button club-button-secondary text-[#934620]"
                      aria-label={`Excluir usuário ${user.nome}`} disabled={Boolean(busy) || loading}
                      onClick={() => setUserToDelete(user)}>
                      <Trash2 aria-hidden="true" className="h-4 w-4" /> Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination pagination={users} label="Paginação de usuários" disabled={loading || Boolean(busy)}
              itemCountLabel={`${users.total} ${users.total === 1 ? "usuário" : "usuários"}`}
              onPageChange={(page) => setQuery({ ...query, page })} />
          </>
        )}
      </section>

      <section className={`${panel} space-y-3`} aria-labelledby="admin-subscriptions-heading">
        <h2 id="admin-subscriptions-heading" className="font-heading text-xl font-bold">Assinaturas</h2>
        {billing?.subscriptions.length === 0 && <p className="text-sm">As assinaturas aparecem após a primeira notificação verificada.</p>}
        <ul className="divide-y divide-[#533827]/10">
          {billing?.subscriptions.map((subscription) => (
            <li className="grid gap-2 py-3 sm:grid-cols-2" key={subscription.id}>
              <div className="min-w-0 break-words">
                <p className="font-semibold">{subscription.email || "Assinatura sem conta vinculada"}</p>
                <p className="text-sm text-[#533827]/80">{statusLabels[subscription.status] ?? subscription.status}
                  {subscription.paidUntil && ` · Paga até ${formatDate.format(new Date(subscription.paidUntil))}`}
                </p>
                <p className="text-xs break-all text-[#533827]/75">
                  {subscription.id.replace(/^hotmart:/, "")}
                </p>
              </div>
              <form className="flex flex-wrap gap-2 sm:items-start" onSubmit={(event) => {
                event.preventDefault();
                const email = String(new FormData(event.currentTarget).get("email"));
                void update(`/api/admin/billing/${encodeURIComponent(subscription.id)}`, { email }, subscription.id, "Conta vinculada à assinatura.");
              }}>
                <input name="email" type="email" required aria-label="E-mail da conta para vincular" placeholder="E-mail da conta no Clube" className={`${input} flex-1`} />
                <button type="submit" disabled={Boolean(busy) || loading} className="club-button club-button-secondary">Vincular conta</button>
              </form>
            </li>
          ))}
        </ul>
        {billing && (
          <Pagination pagination={billing} label="Paginação de assinaturas" disabled={loading || Boolean(busy)}
            itemCountLabel={`${billing.total} ${billing.total === 1 ? "assinatura" : "assinaturas"}`}
            onPageChange={setBillingPage} />
        )}
      </section>
      {inviteTarget && (
        <InviteUserDialog target={inviteTarget === "new" ? undefined : inviteTarget} onClose={() => setInviteTarget(undefined)}
          onCreated={(email) => {
            setSearch(email);
            setQuery({ text: email, page: 1 });
          }} />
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
