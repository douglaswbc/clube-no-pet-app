"use client";

import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";

import { input, panel, requestJson } from "./shared";

export default function AdminLogin({ configured }: { configured: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [factor, setFactor] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await requestJson("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, factor }),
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
        <div>
          <h1 className="font-heading text-2xl font-bold">Administração</h1>
          <p className="text-sm">Clube Nó Pet</p>
        </div>
        {configured ? (
          <form onSubmit={signIn} className="space-y-3">
            <label className="block text-sm font-semibold" htmlFor="admin-email">
              E-mail administrativo
            </label>
            <input
              id="admin-email"
              className={`${input} w-full`}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <label className="block text-sm font-semibold" htmlFor="admin-password">
              Senha administrativa
            </label>
            <input
              id="admin-password"
              className={`${input} w-full`}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <label className="block text-sm font-semibold" htmlFor="admin-factor">Código do autenticador ou de recuperação</label>
            <input id="admin-factor" className={`${input} w-full`} autoComplete="one-time-code" value={factor} onChange={event=>setFactor(event.target.value)} maxLength={100}/>
            <p className="text-xs">No primeiro acesso de uma conta individual, deixe o código vazio para configurar o autenticador.</p>
            {error && (
              <p role="alert" className="text-sm text-[#934620]">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} className="club-button club-button-primary w-full">
              {busy ? "Entrando…" : "Entrar no painel"}
            </button>
            <p className="text-xs text-[#533827]/70">
              Após várias tentativas, aguarde 15 minutos antes de tentar novamente.
            </p>
          </form>
        ) : (
          <p className="text-sm">Configure as credenciais administrativas no servidor para ativar o painel.</p>
        )}
        <a href="/app" className="text-sm font-semibold text-[#934620] underline">
          Voltar ao Clube
        </a>
      </section>
    </main>
  );
}
