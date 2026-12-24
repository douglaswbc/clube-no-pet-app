"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { legalPaths } from "@/lib/terms";

const inputClass = "mt-1 block w-full rounded-xl border border-[#533827]/20 bg-white px-3 py-2.5 text-[#533827]";

export default function SignupForm({ referralCode = "", utmSource = "", utmMedium = "", utmCampaign = "", utmContent = "", utmTerm = "", next }: { referralCode?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string; utmTerm?: string; next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const payload = confirming ? {
      email,
      nome: fields.get("nome"),
      code: fields.get("code"),
      password: fields.get("password"),
      acceptedTerms: fields.get("terms") === "on",
      referralCode,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
    } : { email, website: fields.get("website"), referralCode, utmSource, utmMedium, utmCampaign, utmContent, utmTerm };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(confirming ? "/api/auth/verify-email" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error ?? "Não foi possível concluir. Tente novamente.");
        return;
      }
      if (confirming) {
        router.replace(next ?? "/app?tab=rg");
        return;
      }
      setEmail(result.email);
      setConfirming(true);
      setNotice("Confira sua caixa de entrada e o spam.");
    } catch {
      setError("Não foi possível conectar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="craft-stitch min-h-screen bg-[#FAF7F2] px-4 py-12 text-[#533827]">
      <div className="mx-auto max-w-lg rounded-3xl border border-[#533827]/10 bg-white p-6 shadow-card sm:p-9">
        <Link href="/" className="text-sm font-bold text-[#934620]">Clube Nó Pet</Link>
        <h1 className="mt-4 font-heading text-3xl font-bold">
          {confirming ? "Confirme seu e-mail" : "Cadastre seu pet grátis"}
        </h1>
        <p className="mt-2 text-sm text-[#533827]/80">
          {confirming ? `Código de confirmação para ${email}.` : "Crie sua conta para cadastrar o primeiro pet e ativar a identificação por QR Code."}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {referralCode && !confirming && <p className="rounded-xl border border-[#8C9A76]/30 bg-[#F3F5EE] px-3 py-2 text-xs text-[#3F4A32]">Você veio por um link de indicação/parceria. O código <strong>{referralCode}</strong> será vinculado à sua conta ao concluir o cadastro e não poderá ser removido.</p>}
          {confirming ? (
            <>
              <label className="block text-sm font-semibold">
                Código de confirmação
                <input name="code" autoComplete="one-time-code" className={inputClass} required maxLength={8} />
              </label>
              <label className="block text-sm font-semibold">
                Seu nome
                <input name="nome" autoComplete="name" className={inputClass} required minLength={2} maxLength={120} />
              </label>
              <label className="block text-sm font-semibold">
                Crie uma senha
                <input name="password" type="password" autoComplete="new-password" className={inputClass} required minLength={12} maxLength={128} />
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input name="terms" type="checkbox" required className="mt-1" />
                <span>
                  Aceito os <Link href={legalPaths.terms} target="_blank" className="underline">Termos de Uso</Link> e a{" "}
                  <Link href={legalPaths.privacy} target="_blank" className="underline">Política de Privacidade</Link>.
                </span>
              </label>
            </>
          ) : (
            <>
              <label className="block text-sm font-semibold">
                E-mail
                <input name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} required />
              </label>
              <input name="website" hidden tabIndex={-1} autoComplete="off" />
            </>
          )}
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
          {notice && <p role="status" className="text-sm">{notice}</p>}
          <button className="club-button club-button-primary w-full" type="submit" disabled={busy}>
            {busy ? "Aguarde…" : confirming ? "Confirmar e cadastrar meu pet" : "Receber código por e-mail"}
          </button>
          {confirming && (
            <button
              type="button"
              className="text-sm font-semibold text-[#934620] underline"
              disabled={busy}
              onClick={() => { setConfirming(false); setError(""); setNotice(""); }}
            >
              Reenviar código ou corrigir e-mail
            </button>
          )}
        </form>
        <p className="mt-6 text-sm">
          Já tem conta? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[#934620] underline">Entrar</Link>
        </p>
      </div>
    </main>
  );
}
