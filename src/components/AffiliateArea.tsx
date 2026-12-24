"use client";

import { useEffect, useState } from "react";
import { Gift, Link2, Lock, Share2 } from "lucide-react";
import { notify } from "@/lib/toast";

export interface AffiliateAreaData {
  kind: "partner" | "tutor";
  partnerName?: string;
  code: string;
  sharePath: string;
  linkedCode?: string | null;
  linkedKind?: "partner" | "tutor" | null;
  metrics: { label: string; value: string }[];
}

export default function AffiliateArea({ data }: { data: AffiliateAreaData }) {
  const [message, setMessage] = useState("");
  const [qrUrl, setQrUrl] = useState("");

  const fullUrl = typeof window !== "undefined" ? `${window.location.origin}${data.sharePath}` : data.sharePath;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const qr = await import("qrcode");
        const url = await qr.toDataURL(fullUrl, { width: 360, margin: 2 });
        if (active) setQrUrl(url);
      } catch {
        // QR é opcional: copiar/compartilhar continuam disponíveis.
      }
    })();
    return () => {
      active = false;
    };
  }, [fullUrl]);

  async function copyText(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(success);
    } catch {
      setMessage("Selecione o texto para copiar.");
    }
  }

  async function share() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: "Clube Nó Pet",
          text: "Crie sua conta gratuita no Clube Nó Pet pelo meu link:",
          url: fullUrl,
        });
        setMessage("Link compartilhado.");
        return;
      } catch (failure) {
        if (failure instanceof Error && failure.name === "AbortError") return;
      }
    }
    await copyText(fullUrl, "Link copiado.");
  }

  return (
    <section aria-labelledby="area-afiliado-titulo" className="border-b border-[#533827]/10 bg-white">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-3">
          <h2 id="area-afiliado-titulo" className="flex items-center gap-2 font-heading text-2xl font-bold text-[#533827]">
            <Gift aria-hidden="true" className="h-6 w-6 text-[#934620]" />
            {data.kind === "partner" ? `Área do afiliado${data.partnerName ? ` — ${data.partnerName}` : ""}` : "Seu link de indicação"}
          </h2>
          <p className="text-sm leading-relaxed text-[#533827]/80">
            {data.kind === "partner"
              ? "Quem se cadastra pelo seu link fica atribuído a você. Na primeira cobrança aprovada de cada indicado, uma comissão é registrada para repasse pelo programa."
              : "Compartilhe seu link: quem se cadastrar por ele fica associado à sua indicação e, no primeiro pagamento aprovado, vocês dois ganham 30 dias do plano comprado."}
          </p>

          {data.linkedCode && (
            <p className="flex items-start gap-2 rounded-xl border border-[#8C9A76]/40 bg-[#F3F5EE] p-3 text-sm text-[#3F4A32]" role="status">
              <Lock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Código vinculado à sua conta: <strong>{data.linkedCode}</strong> (
                {data.linkedKind === "partner" ? "parceiro" : "tutor"}) — permanente, não pode ser removido.
              </span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-xl border border-[#533827]/15 bg-[#FAF7F2] px-3 py-2 font-heading text-lg font-bold tracking-wide text-[#533827]">
              {data.code}
            </code>
            <button type="button" className="club-button club-button-secondary" onClick={() => void copyText(data.code, "Código copiado.")}>
              Copiar código
            </button>
          </div>

          <div>
            <label htmlFor="affiliate-share-url" className="mb-1 block text-sm font-semibold text-[#533827]">Seu link</label>
            <div className="flex flex-wrap items-stretch gap-2">
              <input
                id="affiliate-share-url"
                type="text"
                readOnly
                value={fullUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3 text-sm"
              />
              <button type="button" className="club-button club-button-secondary" onClick={() => void copyText(fullUrl, "Link copiado.")}>
                <Link2 aria-hidden="true" className="h-4 w-4" /> Copiar link
              </button>
              <button type="button" className="club-button club-button-secondary" onClick={() => void share()}>
                <Share2 aria-hidden="true" className="h-4 w-4" /> Compartilhar
              </button>
            </div>
            {message && <p role="status" className="mt-2 text-xs text-[#533827]/70">{message}</p>}
          </div>

          {data.metrics.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              {data.metrics.map((metric) => (
                <div key={metric.label} className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#533827]/65">{metric.label}</dt>
                  <dd className="mt-1 font-heading text-lg font-bold text-[#533827]">{metric.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-5 text-center">
          <p className="font-heading font-bold text-[#533827]">QR do seu link</p>
          {qrUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrUrl} alt="QR Code do seu link de indicação" width={180} height={180} className="rounded-xl bg-white p-2" />
          ) : (
            <p role="status" className="text-sm text-[#533827]/70">Gerando QR Code…</p>
          )}
          <button
            type="button"
            className="club-button club-button-secondary"
            disabled={!qrUrl}
            onClick={() => {
              const anchor = document.createElement("a");
              anchor.href = qrUrl;
              anchor.download = data.kind === "partner" ? "qrcode-afiliado-clube-no-pet.png" : "qrcode-indicacao-clube-no-pet.png";
              anchor.click();
              notify.success("QR Code baixado.");
            }}
          >
            Baixar QR Code
          </button>
        </div>
      </div>
    </section>
  );
}
