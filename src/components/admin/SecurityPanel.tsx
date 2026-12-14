"use client";
import { useState, type FormEvent } from "react";
import { adminRoles, adminRoleLabels, type AdminRole } from "@/lib/admin-permissions";
import { confirmAction } from "@/components/ConfirmDialog";
import { notify } from "@/lib/toast";
import { input, panel, requestJson } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";

interface SecurityData {
  account: { email: string; role: AdminRole; kind: string; enrolled: boolean; authenticatedAt: string };
  canManage: boolean; legacyEnabled: boolean;
  users: { id: string; email: string; name: string; role: AdminRole; active: boolean; mfaEnabled: boolean }[];
}
export default function SecurityPanel() {
  const query = useAdminQuery<SecurityData>("/api/admin/security");
  const [busy,setBusy] = useState(false);
  const [setup,setSetup] = useState<{secret:string;qr:string}>();
  const [codes,setCodes] = useState<string[]>();
  const account = query.data?.account;
  async function send(body: Record<string,unknown>, confirmation = true) {
    if (confirmation && !(await confirmAction({title:"Confirmar alteração de segurança?",description:"A ação será registrada na auditoria.",confirmLabel:"Confirmar alteração"}))) return false;
    setBusy(true);
    try {
      const result = await requestJson<{secret?:string;qr?:string;recoveryCodes?:string[]}>("/api/admin/security",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if (result.secret && result.qr) setSetup({secret:result.secret,qr:result.qr});
      if (result.recoveryCodes) {setCodes(result.recoveryCodes);setSetup(undefined);}
      await query.refresh();
      notify.success("Operação concluída.");
      return true;
    } catch (error) {notify.error(error instanceof Error?error.message:"Falha ao salvar.");return false;}
    finally {setBusy(false);}
  }
  function data(event: FormEvent<HTMLFormElement>) { event.preventDefault();return Object.fromEntries(new FormData(event.currentTarget)); }
  async function reauthenticate(event: FormEvent<HTMLFormElement>) {
    const values = data(event);setBusy(true);
    try {await requestJson("/api/admin/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...values,email:account?.email})});window.location.reload();}
    catch(error){notify.error(error instanceof Error?error.message:"Falha ao confirmar identidade.");setBusy(false);}
  }
  return <div className="space-y-4"><QueryStatus {...query}/>
    {codes && <section className={`${panel} space-y-3`}><h2 className="font-heading text-xl font-bold">Guarde seus códigos de recuperação</h2><p className="text-sm">Cada código pode ser usado uma única vez no lugar do código do autenticador. Guarde-os em um local privado. Eles não serão exibidos novamente.</p><ul className="grid gap-2 font-mono text-sm sm:grid-cols-2">{codes.map(code=><li key={code}>{code}</li>)}</ul><button className="club-button club-button-primary" onClick={()=>window.location.assign("/admin/seguranca")}>Guardei os códigos</button></section>}
    {account && !account.enrolled && !codes && <section className={`${panel} space-y-4`}>
      <h2 className="font-heading text-xl font-bold">Proteja sua conta administrativa</h2><p className="text-sm">Configure um aplicativo autenticador e uma nova senha pessoal para liberar o painel.</p>
      <button className="club-button club-button-secondary" disabled={busy} onClick={()=>void send({action:"startEnrollment"},false)}>Configurar autenticador</button>
      {setup && <><img src={setup.qr} width={240} height={240} alt="QR Code para configurar seu aplicativo autenticador"/><label className="block text-sm">Chave para cadastro manual<input className={`${input} mt-1 w-full font-mono`} readOnly value={setup.secret}/></label>
        <form className="grid gap-3" onSubmit={event=>void send({action:"finishEnrollment",...data(event)},false)}>
          <label className="grid gap-1 text-sm">Código do autenticador<input className={input} name="factor" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required/></label>
          <label className="grid gap-1 text-sm">Nova senha pessoal<input className={input} name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label>
          <button className="club-button club-button-primary justify-self-start" disabled={busy}>Ativar proteção</button>
        </form></>}
    </section>}
    {account?.enrolled && !codes && <>
      <section className={`${panel} space-y-3`}><h2 className="font-heading text-xl font-bold">Sua sessão</h2><p className="text-sm">{account.email} · {adminRoleLabels[account.role]} · {account.kind === "legacy"?"Acesso de transição":"Conta individual com segundo fator"}</p>
        <p className="text-sm">Operações sensíveis exigem autenticação nos últimos 15 minutos. Confirme sua identidade para renovar esse período.</p>
        <form onSubmit={reauthenticate} className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Senha atual<input className={input} type="password" name="password" autoComplete="current-password" required/></label>
          {account.kind === "individual" && <label className="grid gap-1 text-sm">Código do autenticador ou de recuperação<input className={input} name="factor" autoComplete="one-time-code" required maxLength={100}/></label>}
          <button className="club-button club-button-secondary justify-self-start" disabled={busy}>Confirmar identidade</button>
        </form>
        {account.kind === "individual" && <div className="flex flex-wrap gap-2"><button className="club-button club-button-secondary" disabled={busy} onClick={()=>void send({action:"recoveryCodes"})}>Substituir códigos de recuperação</button><button className="club-button club-button-secondary" disabled={busy} onClick={()=>void send({action:"revokeSessions"})}>Encerrar outras sessões</button></div>}
      </section>
      {account.kind === "individual" && <form className={`${panel} grid gap-3 sm:grid-cols-2`} onSubmit={async event=>{const form=event.currentTarget;if(await send({action:"password",...data(event)}))form.reset();}}>
        <h2 className="font-heading text-xl font-bold sm:col-span-2">Alterar senha pessoal</h2>
        <label className="grid gap-1 text-sm">Senha atual<input className={input} type="password" name="currentPassword" autoComplete="current-password" required/></label>
        <label className="grid gap-1 text-sm">Nova senha<input className={input} type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
        <button className="club-button club-button-primary justify-self-start" disabled={busy}>Alterar senha</button>
      </form>}
      {query.data?.canManage && <>
        {query.data.legacyEnabled && <p className="rounded-xl bg-[#F8ECE3] p-4 text-sm">O acesso administrativo legado está habilitado. Após validar duas contas com TOTP e a recuperação, o operador do servidor pode desativá-lo conforme o guia de segurança.</p>}
        <form className={`${panel} grid gap-3 sm:grid-cols-2`} onSubmit={async event=>{const form=event.currentTarget;if(await send({action:"create",...data(event)}))form.reset();}}>
          <h2 className="font-heading text-xl font-bold sm:col-span-2">Criar administrador</h2>
          <label className="grid gap-1 text-sm">Nome<input className={input} name="name" required maxLength={100}/></label>
          <label className="grid gap-1 text-sm">E-mail<input className={input} name="email" type="email" required maxLength={254}/></label>
          <label className="grid gap-1 text-sm">Perfil<select className={input} name="role" defaultValue="support">{adminRoles.map(role=><option key={role} value={role}>{adminRoleLabels[role]}</option>)}</select></label>
          <label className="grid gap-1 text-sm">Senha provisória<input className={input} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
          <label className="grid gap-1 text-sm sm:col-span-2">Justificativa<input className={input} name="reason" required minLength={10} maxLength={300}/></label>
          <p className="text-sm sm:col-span-2">Entregue a senha provisória por um canal privado. O titular precisará substituí-la e validar o autenticador antes de acessar os dados.</p>
          <button className="club-button club-button-primary justify-self-start" disabled={busy}>Criar conta</button>
        </form>
        <section className={`${panel} space-y-4`}><h2 className="font-heading text-xl font-bold">Administradores</h2>
          {query.data.users.length === 0 && <p className="text-sm">Nenhuma conta individual cadastrada.</p>}
          {query.data.users.map(user=><details key={user.id} className="rounded-xl border border-[#533827]/15 p-3"><summary className="cursor-pointer break-words text-sm font-semibold">{user.name} · {user.email} · {user.active?"Ativo":"Suspenso"} · {user.mfaEnabled?"TOTP ativo":"Configuração pendente"}</summary>
            <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={event=>{const values=data(event);void send({...values,action:"update",id:user.id,active:values.active === "on"});}}>
              <label className="grid gap-1 text-sm">Perfil<select className={input} name="role" defaultValue={user.role}>{adminRoles.map(role=><option key={role} value={role}>{adminRoleLabels[role]}</option>)}</select></label>
              <label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={user.active}/>Conta ativa</label>
              <label className="grid gap-1 text-sm sm:col-span-2">Justificativa<input className={input} name="reason" required minLength={10} maxLength={300}/></label>
              <button className="club-button club-button-secondary justify-self-start" disabled={busy || user.email === account.email}>Salvar permissões</button>
            </form>
            <form className="mt-4 grid gap-3 border-t border-[#533827]/15 pt-4 sm:grid-cols-2" onSubmit={async event=>{const form=event.currentTarget;if(await send({action:"resetFactor",id:user.id,...data(event)}))form.reset();}}>
              <label className="grid gap-1 text-sm">Nova senha provisória<input className={input} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
              <label className="grid gap-1 text-sm">Motivo da recuperação<input className={input} name="reason" required minLength={10} maxLength={300}/></label>
              <button className="club-button club-button-secondary justify-self-start" disabled={busy || user.email === account.email}>Redefinir credenciais e segundo fator</button>
            </form>
          </details>)}
        </section>
      </>}
    </>}
  </div>;
}
