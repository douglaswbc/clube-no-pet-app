"use client";
import { useEffect, useState } from "react";
import { Gift, Link2, Share2 } from "lucide-react";

interface ReferralSummary {
  code: string;
  sharePath: string;
  active: boolean;
  pending: number;
  rewarded: number;
  reversed: number;
  linked?: { code: string; kind: "tutor" | "partner"; label: string; status: string } | null;
}

const panel = "space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";

export default function ReferralCard() {
  const [summary, setSummary] = useState<ReferralSummary>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/referrals", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar suas indicações.");
        if (!controller.signal.aborted) setSummary(data);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Falha ao carregar.");
      });
    return () => controller.abort();
  }, []);

  function shareUrl(): string {
    if (!summary) return "";
    if (typeof window === "undefined") return summary.sharePath;
    return `${window.location.origin}${summary.sharePath}`;
  }

  async function copyText(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(success);
    } catch {
      setMessage("Selecione o texto para copiar.");
    }
  }

  async function share() {
    if (!summary) return;
    const url = shareUrl();
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: "Clube Nó Pet",
          text: "Crie sua conta gratuita no Clube Nó Pet pelo meu link de indicação:",
          url,
        });
        setMessage("Link compartilhado.");
        return;
      } catch (failure) {
        if (failure instanceof Error && failure.name === "AbortError") return;
      }
    }
    await copyText(url, "Link copiado.");
  }

  return (
    <section className={panel} aria-labelledby="account-referral-heading">
      <h3 id="account-referral-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
        <Gift aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Indique e ganhe
      </h3>
      {error && <p role="alert" className="text-sm text-[#934620]">{error}</p>}
      {!summary ? (
        !error && <p role="status" className="text-sm">Carregando seu código…</p>
      ) : (
        <>
          <p className="text-sm text-[#533827]/80">
            Compartilhe seu link. Quem se cadastrar por ele já fica associado à sua indicação e, ao assinar informando o código, ganha 30 dias grátis — e você também.
          </p>
          <div>
            <label htmlFor="account-referral-url" className="mb-1 block text-sm font-semibold">Seu link de indicação</label>
            <div className="flex flex-wrap items-stretch gap-2">
              <input
                id="account-referral-url"
                type="text"
                readOnly
                value={shareUrl()}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3 text-sm"
              />
              <button type="button" className="club-button club-button-secondary" onClick={() => void copyText(shareUrl(), "Link copiado.")}>
                <Link2 aria-hidden="true" className="h-4 w-4" /> Copiar link
              </button>
              <button type="button" className="club-button club-button-secondary" onClick={() => void share()}>
                <Share2 aria-hidden="true" className="h-4 w-4" /> Compartilhar
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-xl border border-[#533827]/15 bg-[#FAF7F2] px-3 py-2 font-heading text-lg font-bold tracking-wide">
              {summary.code}
            </code>
            <button type="button" className="club-button club-button-secondary" onClick={() => void copyText(summary.code, "Código copiado.")}>
              Copiar código
            </button>
            {message && <span role="status" className="text-xs">{message}</span>}
          </div>
          {summary.linked ? (
            <p className="rounded-xl border border-[#8C9A76]/40 bg-[#F3F5EE] p-3 text-sm">
              <strong>Código vinculado à sua conta:</strong> {summary.linked.code} (
              {summary.linked.kind === "partner" ? `parceiro ${summary.linked.label}` : `indicação de ${summary.linked.label}`})
              {" "}— permanente, não pode ser removido.
              {summary.linked.kind === "tutor" && " A recompensa sai no primeiro pagamento aprovado."}
            </p>
          ) : (
            <p className="text-sm text-[#533827]/80">
              Você ainda não tem um código vinculado. Ao assinar, pode informar um código de tutor ou de parceiro em “Tem um código de indicação?”; ele ficará vinculado à sua conta.
            </p>
          )}
          <p className="text-sm">
            Indicados recompensados: <strong>{summary.rewarded}</strong>
            {summary.pending > 0 && <> · aguardando primeiro pagamento: <strong>{summary.pending}</strong></>}
            {summary.reversed > 0 && <> · revertidos: {summary.reversed}</>}
          </p>
          <p className="text-xs text-[#533827]/70">
            A recompensa é aplicada somente após o pagamento aprovado. Em caso de reembolso, os dias são revogados.
          </p>
        </>
      )}
    </section>
  );
}
