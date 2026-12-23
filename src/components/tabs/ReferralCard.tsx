"use client";
import { useEffect, useState } from "react";
import { Gift } from "lucide-react";

interface ReferralSummary {
  code: string;
  active: boolean;
  pending: number;
  rewarded: number;
  reversed: number;
}

const panel = "space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";

export default function ReferralCard() {
  const [summary, setSummary] = useState<ReferralSummary>();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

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

  async function copy() {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary.code);
      setCopied("Copiado.");
    } catch {
      setCopied("Selecione o código para copiar.");
    }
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
            Compartilhe seu código. Quem assinar um plano informando-o ganha 30 dias grátis, e você também.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-xl border border-[#533827]/15 bg-[#FAF7F2] px-3 py-2 font-heading text-lg font-bold tracking-wide">
              {summary.code}
            </code>
            <button type="button" className="club-button club-button-secondary" onClick={() => void copy()}>
              Copiar código
            </button>
            {copied && <span role="status" className="text-xs">{copied}</span>}
          </div>
          <p className="text-sm">
            Indicados recompensados: <strong>{summary.rewarded}</strong>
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
