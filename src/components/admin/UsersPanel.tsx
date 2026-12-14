"use client";
import { useAdminAccess } from "./AdminAccess";

import { notify } from "@/lib/toast";

import { useState } from "react";
import { ArrowRight, Download, KeyRound, Search, Trash2, UserPlus } from "lucide-react";

import { input, panel, formatDate, formatTime, AdminUser, UserPage, Pagination } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
import { useSearchParams } from "next/navigation";
import InviteUserDialog from "./InviteUserDialog";
import DeleteUserDialog from "./DeleteUserDialog";
import UserDetailDialog from "./UserDetailDialog";
export default function UsersPanel() {
  const can = useAdminAccess();
  const params = useSearchParams();
  const [busy, setBusy] = useState("");
  const [userToDelete, setUserToDelete] = useState<AdminUser>();
  const [detailUser, setDetailUser] = useState<AdminUser>();
  const [inviteTarget, setInviteTarget] = useState<"new" | AdminUser>();
  const [userSearch, setUserSearch] = useState(params.get("q") || "");
  const [userAccess, setUserAccess] = useState("");
  const [plan, setPlan] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [needsPassword, setNeedsPassword] = useState(params.get("needsPassword") === "1");
  const [withoutPets, setWithoutPets] = useState(params.get("hasPets") === "0");
  const [withoutPush, setWithoutPush] = useState(params.get("hasPush") === "0");
  const [userPage, setUserPage] = useState(1);

  const queryParams = new URLSearchParams({
    page: String(userPage),
    q: userSearch,
    access: userAccess,
    plan, from, to,
    needsPassword: needsPassword ? "1" : "",
    hasPets: withoutPets ? "0" : "",
    hasPush: withoutPush ? "0" : "",
  });
  const query = useAdminQuery<UserPage>("/api/admin/users?" + queryParams);
  const { data: users, loading, refresh } = query;

  return (
    <>
      <QueryStatus {...query} />
      <div className="space-y-4">
        <section className={`${panel} space-y-4`} aria-labelledby="admin-users-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="admin-users-heading" className="font-heading text-xl font-bold">
              Usuários
            </h2>
            <div className="flex flex-wrap gap-2">
              <a href={can("users.export")?"/api/admin/users/export":undefined} aria-disabled={!can("users.export")} className="club-button club-button-secondary" download>
                <Download aria-hidden="true" className="h-4 w-4" /> Exportar CSV
              </a>
              <button
                type="button"
                className="club-button club-button-primary"
                disabled={Boolean(busy) || !can("users.write")}
                onClick={() => setInviteTarget("new")}
              >
                <UserPlus aria-hidden="true" className="h-4 w-4" /> Cadastrar sem assinatura
              </button>
            </div>
          </div>

          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setUserPage(1);
            }}
          >
            <div className="min-w-48 flex-1">
              <label htmlFor="admin-user-search" className="block text-xs font-semibold">
                Nome ou e-mail
              </label>
              <input
                id="admin-user-search"
                className={`${input} w-full`}
                placeholder="Buscar usuário"
                value={userSearch}
                onChange={(event) => {
                  setUserSearch(event.target.value);
                  setUserPage(1);
                }}
              />
            </div>
            <div>
              <label htmlFor="admin-user-access" className="block text-xs font-semibold">
                Acesso
              </label>
              <select
                id="admin-user-access"
                className={input}
                value={userAccess}
                onChange={(event) => {
                  setUserAccess(event.target.value);
                  setUserPage(1);
                }}
              >
                <option value="">Todos</option>
                <option value="automatic">Automático</option>
                <option value="allowed">Liberado manualmente</option>
                <option value="blocked">Suspenso</option>
              </select>
            </div>
            <label className="text-xs font-semibold">Plano atual
              <select className={`${input} block`} value={plan} onChange={event=>{setPlan(event.target.value);setUserPage(1);}}>
                <option value="">Todos os planos</option>
                {users?.plans.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold">Cadastro desde
              <input type="date" className={`${input} block`} value={from} onChange={event=>{setFrom(event.target.value);setUserPage(1);}} />
            </label>
            <label className="text-xs font-semibold">Cadastro até
              <input type="date" className={`${input} block`} value={to} onChange={event=>{setTo(event.target.value);setUserPage(1);}} />
            </label>
            <button type="submit" className="club-button club-button-secondary" disabled={loading}>
              <Search aria-hidden="true" className="h-4 w-4" /> Buscar
            </button>
          </form>

          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={needsPassword}
                onChange={(event) => {
                  setNeedsPassword(event.target.checked);
                  setUserPage(1);
                }}
              />
              Sem senha
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={withoutPets}
                onChange={(event) => {
                  setWithoutPets(event.target.checked);
                  setUserPage(1);
                }}
              />
              Sem pets
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={withoutPush}
                onChange={(event) => {
                  setWithoutPush(event.target.checked);
                  setUserPage(1);
                }}
              />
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
                        {user.planName} · {user.membership.label} · {user.petsCount} pet(s) · {user.pushDevices} dispositivo(s) push
                        {user.needsPassword && (
                          <span className="ml-1 rounded-full bg-[#F8ECE3] px-2 py-0.5 text-[10px] font-bold text-[#934620]">
                            SEM SENHA
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#533827]/70">
                        Cadastro em {formatDate.format(new Date(user.createdAt))} · Último acesso:{" "}
                        {user.lastAccessAt ? formatTime.format(new Date(user.lastAccessAt)) : "nunca"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="club-button club-button-secondary"
                        disabled={Boolean(busy) || loading}
                        onClick={() => setDetailUser(user)}
                      >
                        Detalhes <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="club-button club-button-secondary"
                        aria-label={`Enviar código de acesso para ${user.nome}`}
                        disabled={Boolean(busy) || loading || !can("users.write")}
                        onClick={() => setInviteTarget(user)}
                      >
                        <KeyRound aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="club-button club-button-secondary text-[#934620]"
                        aria-label={`Excluir usuário ${user.nome}`}
                        disabled={Boolean(busy) || loading || !can("users.write")}
                        onClick={() => setUserToDelete(user)}
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination
                pagination={users}
                label="Paginação de usuários"
                disabled={loading || Boolean(busy)}
                itemCountLabel={`${users.total} ${users.total === 1 ? "usuário" : "usuários"}`}
                onPageChange={setUserPage}
              />
            </>
          )}
        </section>
      </div>{" "}
      {inviteTarget && (
        <InviteUserDialog
          target={inviteTarget === "new" ? undefined : inviteTarget}
          onClose={() => setInviteTarget(undefined)}
          onCreated={(email) => {
            setUserSearch(email);
            setUserAccess("");
            setPlan("");setFrom("");setTo("");
            setNeedsPassword(false);
            setWithoutPets(false);
            setWithoutPush(false);
            setUserPage(1);
          }}
        />
      )}
      {detailUser && (
        <UserDetailDialog user={detailUser} onClose={() => setDetailUser(undefined)} onChanged={refresh} />
      )}
      {userToDelete && (
        <DeleteUserDialog
          user={userToDelete}
          onCancel={() => setUserToDelete(undefined)}
          onDeleted={async () => {
            await refresh();
            setUserToDelete(undefined);
            notify.success("Usuário excluído.");
          }}
        />
      )}
    </>
  );
}
