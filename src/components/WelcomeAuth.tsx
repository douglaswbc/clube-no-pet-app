"use client";

import { notify } from "@/lib/toast";
import { useState, type FormEvent } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { accountEmailCodeSchema, accountEmailSchema, newPasswordSchema, setupCodeSchema } from "@/lib/account-form";

interface UserData {
  id: string;
  email: string;
  nome: string;
  membership?: { allowed: boolean; label: string };
}

interface WelcomeAuthProps {
  onAuthenticated: (user: UserData) => void;
  /** "page" ocupa a tela inteira; "embedded" entrega só o formulário para compor outra página. */
  variant?: "page" | "embedded";
}

type AuthMode = "login" | "register" | "invite" | "recovery";
const field = "w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-4 py-3 text-sm text-[#533827] placeholder:text-[#533827]/40 focus:border-[#C86432] focus:bg-white focus:outline-hidden";
const label = "mb-1.5 block text-xs font-semibold text-[#533827]";
const textButton = "inline-flex min-h-11 items-center text-sm font-semibold text-[#934620] underline disabled:opacity-50";

export default function WelcomeAuth({ onAuthenticated, variant = "page" }: WelcomeAuthProps) {
  const embedded = variant === "embedded";
  const [mode, setMode] = useState<AuthMode>("login");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState<"submit" | "email" | null>(null);
  const [error, setError] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const registering = mode === "register";
  const invited = mode === "invite";
  const recovering = mode === "recovery";
  const firstAccess = registering || invited;
  const settingPassword = invited || recovering;
  const needsCode = mode !== "login";

  function changeMode(next: AuthMode) {
    setMode(next);
    setAccessCode("");
    setPassword("");
    setConfirmation("");
    setError("");
  }

  async function requestCode() {
    if (pending) return;
    setError("");
    const address = accountEmailSchema.safeParse(email);
    if (!address.success) {
      setError(address.error.issues[0].message);
      return;
    }

    setPending("email");
    try {
      const response = await fetch("/api/auth/email-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address.data, purpose: recovering ? "recovery" : "activation" }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        notify.error(data.error || "Não foi possível enviar o código. Tente novamente.");
        return;
      }
      notify.info(recovering
        ? "Se o e-mail estiver cadastrado, você receberá um código válido por 15 minutos."
        : "Se a assinatura estiver vigente, você receberá um código válido por 24 horas.");
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setPending(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");

    const address = accountEmailSchema.safeParse(email);
    if (!address.success) {
      setError(address.error.issues[0].message);
      return;
    }

    if (needsCode) {
      const codeSchema = registering ? accountEmailCodeSchema : setupCodeSchema;
      const code = codeSchema.safeParse(accessCode);
      if (!code.success) {
        setError(code.error.issues[0].message);
        return;
      }
      const parsed = newPasswordSchema.safeParse(password);
      if (!parsed.success) {
        setError(parsed.error.issues[0].message);
        return;
      }
      if (password !== confirmation) {
        setError("A confirmação precisa ser igual à senha.");
        return;
      }
      if (!acceptedTerms) {
        setError("Aceite os Termos de Uso e a Política de Privacidade para continuar.");
        return;
      }
    }

    setPending("submit");
    try {
      const endpoint = settingPassword ? "/api/auth/reset-password" : "/api/auth/login";
      const payload = settingPassword
        ? { email: address.data, code: accessCode, password, acceptedTerms }
        : { mode, nome, email: address.data, accessCode, password, acceptedTerms };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Não foi possível concluir. Tente novamente.");
        return;
      }
      if (settingPassword) {
        changeMode("login");
        notify.success(invited ? "Senha criada. Entre com seu e-mail e sua senha." : "Senha alterada. Entre com a nova senha.");
      } else {
        onAuthenticated(data.user);
      }
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setPending(null);
    }
  }
  return (
    <div className={embedded ? "" : "min-h-screen bg-[#FAF7F2] craft-stitch flex flex-col justify-center px-4 py-8"}>
      <div className={embedded ? "w-full" : "mx-auto w-full max-w-md"}>
        {!embedded && (
          <div className="text-center mb-6">
            <div className="mx-auto mb-4 h-24 w-24 rounded-full border-2 border-[#C86432] bg-[#FAF7F2] p-1 shadow-card overflow-hidden">
              <img
                src="/icons/icon-192x192.png"
                alt="Ateliê Nó Pet"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8C9A76]/15 px-3 py-1 text-xs font-semibold text-[#533827] mb-2">
              <Sparkles className="h-3.5 w-3.5 text-[#8C9A76]" />
              Área Exclusiva de Membros
            </span>
            <h1 className="font-heading text-3xl font-bold text-[#533827] tracking-tight">
              Clube Nó Pet
            </h1>
            <p className="text-sm text-[#533827]/75 mt-1">
              por <span className="font-semibold text-[#C86432]">Ateliê Nó Pet</span> • Feito à mão com amor
            </p>
          </div>
        )}


        <div className="rounded-2xl border border-[#533827]/10 bg-white p-6 shadow-card">
          {recovering ? (
            <div className="mb-4">
              <button type="button" className={textButton} disabled={Boolean(pending)} onClick={() => changeMode("login")}>
                Voltar para entrar
              </button>
              <h2 className="font-heading text-xl font-bold text-[#533827]">Recuperar senha</h2>
            </div>
          ) : (
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-1">
              <button type="button" disabled={Boolean(pending)} aria-pressed={!firstAccess}
                onClick={() => changeMode("login")}
                className={`min-h-11 rounded-lg px-2 text-xs font-semibold ${!firstAccess ? "bg-[#C86432] text-white shadow-xs" : "text-[#533827]/75"}`}>
                Já tenho acesso
              </button>
              <button type="button" disabled={Boolean(pending)} aria-pressed={firstAccess}
                onClick={() => { if (!firstAccess) changeMode("register"); }}
                className={`min-h-11 rounded-lg px-2 text-xs font-semibold ${firstAccess ? "bg-[#C86432] text-white shadow-xs" : "text-[#533827]/75"}`}>
                Primeiro acesso
              </button>
            </div>
          )}

          {firstAccess && (
            <div className="mb-4">
              <p className="text-sm text-[#533827]/80">
                {invited ? "Use o e-mail cadastrado e o código recebido do administrador." : "Use o e-mail e o código individual da compra na Hotmart."}
              </p>
              <button type="button" className={textButton} disabled={Boolean(pending)} onClick={() => changeMode(invited ? "register" : "invite")}>
                {invited ? "Comprei pela Hotmart" : "Recebi um código do administrador"}
              </button>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            {registering && (
              <div>
                <label htmlFor="auth-name" className={label}>Seu nome</label>
                <input id="auth-name" autoComplete="name" required value={nome} onChange={event => setNome(event.target.value)} className={field} />
              </div>
            )}
            <div>
              <label htmlFor="auth-email" className={label}>{registering ? "E-mail da compra" : "E-mail"}</label>
              <input id="auth-email" autoComplete="email" type="email" required maxLength={254} value={email}
                onChange={event => setEmail(event.target.value)} className={field} />
            </div>
            {needsCode && (
              <div>
                <label htmlFor="auth-code" className={label}>{invited ? "Código do administrador" : "Código recebido"}</label>
                <input id="auth-code" autoComplete="one-time-code" autoCapitalize="off" spellCheck={false}
                  required maxLength={registering ? 8 : undefined} value={accessCode}
                  onChange={event => setAccessCode(event.target.value)} className={field} />
                {!invited && (
                  <button type="button" className={textButton} disabled={Boolean(pending)} onClick={() => void requestCode()}>
                    {pending === "email" ? "Solicitando…" : "Solicitar código por e-mail"}
                  </button>
                )}
              </div>
            )}
            <div>
              <label htmlFor="auth-password" className={label}>{needsCode ? "Nova senha" : "Senha"}</label>
              <input id="auth-password" type="password" required maxLength={128}
                autoComplete={needsCode ? "new-password" : "current-password"} value={password}
                onChange={event => setPassword(event.target.value)} className={field}
                aria-describedby={needsCode ? "auth-password-help" : undefined} />
              {needsCode && <p id="auth-password-help" className="mt-1 text-xs text-[#533827]/75">Use pelo menos 12 caracteres.</p>}
              {!needsCode && (
                <button type="button" className={textButton} disabled={Boolean(pending)} onClick={() => changeMode("recovery")}>
                  Esqueci minha senha
                </button>
              )}
            </div>
            {needsCode && (
              <div>
                <label htmlFor="auth-confirm-password" className={label}>Confirmar senha</label>
                <input id="auth-confirm-password" type="password" required maxLength={128} autoComplete="new-password"
                  value={confirmation} onChange={event => setConfirmation(event.target.value)} className={field} />
              </div>
            )}
            {needsCode && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/70 p-3">
                <input
                  id="auth-terms"
                  type="checkbox"
                  required
                  checked={acceptedTerms}
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#C86432]"
                />
                <label htmlFor="auth-terms" className="text-xs leading-relaxed text-[#533827]/85">
                  Li e aceito os{" "}
                  <a href="/legal/termos" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                    Termos de Uso
                  </a>{" "}
                  e a{" "}
                  <a href="/legal/privacidade" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                    Política de Privacidade
                  </a>
                  .
                </label>
              </div>
            )}
            {error && <p role="alert" className="rounded-xl bg-[#C86432]/10 px-3.5 py-2.5 text-sm text-[#934620]">{error}</p>}
            <button type="submit" disabled={Boolean(pending)} className="club-button club-button-primary w-full">
              {pending === "submit" ? "Aguarde…" : recovering ? "Redefinir senha" : firstAccess ? "Ativar meu acesso" : "Entrar no Clube"}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </form>
        </div>

        <nav aria-label="Documentos legais" className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#533827]/75">
          <a href="/legal/termos" className="underline hover:text-[#934620]">Termos de Uso</a>
          <a href="/legal/privacidade" className="underline hover:text-[#934620]">Privacidade</a>
          <a href="/legal/reembolso" className="underline hover:text-[#934620]">Cancelamento e reembolso</a>
        </nav>
      </div>
    </div>
  );
}
