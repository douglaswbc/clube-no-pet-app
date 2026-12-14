"use client";

import { notify } from "@/lib/toast";

import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, ScrollText } from "lucide-react";

import { brlToCents, centsToBrlInput, formatBRL, monthlyFromAnnual } from "@/lib/money";

import {
  input,
  panel,
  formatTime,
  LegalField,
  LegalSettingsResponse,
  LegalFormValues,
  LegalDocuments,
  legalFieldLabels,
  legalPreviewLinks,
  requestJson,
} from "./shared";

function formFromLegalSettings(settings: LegalSettingsResponse): LegalFormValues {
  return {
    companyName: settings.companyName,
    cnpj: settings.cnpj,
    address: settings.address,
    supportEmail: settings.supportEmail,
    dpoEmail: settings.dpoEmail,
    jurisdiction: settings.jurisdiction,
    priceMonthly: centsToBrlInput(settings.priceMonthlyCents),
    priceAnnual: centsToBrlInput(settings.priceAnnualCents),
    checkoutMonthlyUrl: settings.checkoutMonthlyUrl,
    checkoutAnnualUrl: settings.checkoutAnnualUrl,
    affiliateUrl: settings.affiliateUrl,
    affiliateFirstPercent: String(settings.affiliateFirstPercent),
    affiliateRecurringPercent: String(settings.affiliateRecurringPercent),
    affiliateAnnualPercent: String(settings.affiliateAnnualPercent),
    siteUrl: settings.siteUrl,
    storeUrl: settings.storeUrl,
    alertEmail: settings.alertEmail,
    requirePaidSubscription: settings.requirePaidSubscription,
    sightingRetentionDays: String(settings.sightingRetentionDays),
    attributionRetentionDays: String(settings.attributionRetentionDays),
    whatsappCost: centsToBrlInput(settings.whatsappCostCents),
    whatsappMonthlyBudget: centsToBrlInput(settings.whatsappMonthlyBudgetCents),
    vapidPublicKey: settings.vapidPublicKey,
    vapidSubject: settings.vapidSubject,
  };
}

function percentValue(value: string) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(100, Math.max(0, parsed));
}

export default function LegalDocumentsCard({
  data,
  onSaved,
}: {
  data: LegalDocuments;
  onSaved: (data: LegalDocuments) => void;
}) {
  const [values, setValues] = useState<LegalFormValues>(() => formFromLegalSettings(data.settings));
  const [saving, setSaving] = useState(false);

  const cadastralFields: { field: LegalField; label: string; type?: string; placeholder: string; wide?: boolean }[] = [
    { field: "companyName", label: "Razão social", placeholder: "Ex.: Clube Nó Pet Tecnologia Ltda." },
    { field: "cnpj", label: "CNPJ", placeholder: "00.000.000/0000-00" },
    {
      field: "address",
      label: "Endereço da sede",
      placeholder: "Rua, número, complemento, bairro, cidade e UF",
      wide: true,
    },
    { field: "supportEmail", label: "E-mail de suporte", type: "email", placeholder: "suporte@seudominio.com.br" },
    {
      field: "dpoEmail",
      label: "E-mail do encarregado (DPO)",
      type: "email",
      placeholder: "privacidade@seudominio.com.br",
    },
    { field: "jurisdiction", label: "Cidade/UF do foro", placeholder: "São Paulo/SP" },
  ];

  const offerMissing = [
    data.settings.priceMonthlyCents <= 0 ? "preço do mensal" : null,
    data.settings.priceAnnualCents <= 0 ? "preço do anual" : null,
    !data.settings.checkoutMonthlyUrl.trim() ? "link do mensal" : null,
    !data.settings.checkoutAnnualUrl.trim() ? "link do anual" : null,
    !data.settings.affiliateUrl.trim() ? "link de afiliados" : null,
  ].filter((item): item is string => Boolean(item));

  const monthlyCents = brlToCents(values.priceMonthly);
  const annualCents = brlToCents(values.priceAnnual);
  const retentionDays = (() => {
    const parsed = Number.parseInt(values.sightingRetentionDays, 10);
    if (!Number.isFinite(parsed)) return 365;
    return Math.min(3650, Math.max(1, parsed));
  })();
  const attributionRetentionDays = (() => {
    const parsed = Number.parseInt(values.attributionRetentionDays, 10);
    if (!Number.isFinite(parsed)) return 730;
    return Math.min(3650, Math.max(30, parsed));
  })();

  function update<K extends keyof LegalFormValues>(field: K, value: LegalFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await requestJson<LegalDocuments>("/api/admin/legal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: values.companyName,
          cnpj: values.cnpj,
          address: values.address,
          supportEmail: values.supportEmail,
          dpoEmail: values.dpoEmail,
          jurisdiction: values.jurisdiction,
          priceMonthlyCents: monthlyCents,
          priceAnnualCents: annualCents,
          checkoutMonthlyUrl: values.checkoutMonthlyUrl.trim(),
          checkoutAnnualUrl: values.checkoutAnnualUrl.trim(),
          affiliateUrl: values.affiliateUrl.trim(),
          affiliateFirstPercent: percentValue(values.affiliateFirstPercent),
          affiliateRecurringPercent: percentValue(values.affiliateRecurringPercent),
          affiliateAnnualPercent: percentValue(values.affiliateAnnualPercent),
          siteUrl: values.siteUrl.trim(),
          storeUrl: values.storeUrl.trim(),
          alertEmail: values.alertEmail.trim(),
          requirePaidSubscription: values.requirePaidSubscription,
          sightingRetentionDays: retentionDays,
          attributionRetentionDays,
          whatsappCostCents: brlToCents(values.whatsappCost),
          whatsappMonthlyBudgetCents: brlToCents(values.whatsappMonthlyBudget),
          vapidPublicKey: values.vapidPublicKey.trim(),
          vapidSubject: values.vapidSubject.trim(),
        }),
      });
      setValues(formFromLegalSettings(result.settings));
      onSaved(result);
      notify.success("Documentos e oferta atualizados.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível salvar os documentos legais.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={panel} aria-labelledby="admin-legal-heading">
      <h2 id="admin-legal-heading" className="flex items-center gap-2 font-heading text-xl font-bold">
        <ScrollText aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Documentos legais e oferta
      </h2>
      <p className="mt-1 text-sm text-[#533827]/80">
        Os dados cadastrais aparecem nos Termos de Uso, na Política de Privacidade e na Política de Cancelamento e
        Reembolso. Os campos de oferta alimentam a página de vendas, a página de afiliados e os documentos legais.
        Campos vazios ficam como <strong>[PREENCHER: ...]</strong> e a página mostra um aviso de documento em revisão.
      </p>

      {data.missingFields.length === 0 ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#8C9A76]/30 bg-[#8C9A76]/10 p-3 text-sm">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#4d6840]" />
          Todos os dados cadastrais estão publicados nos documentos legais.
        </p>
      ) : (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#DF8A58]/40 bg-[#F8ECE3]/70 p-3 text-sm">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#934620]" />
          <span>
            Ainda falta preencher: {data.missingFields.map((field) => legalFieldLabels[field]).join(", ")}. Enquanto
            isso, as páginas públicas exibem o marcador no lugar do dado.
          </span>
        </p>
      )}

      {offerMissing.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#DF8A58]/40 bg-[#F8ECE3]/70 p-3 text-sm">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#934620]" />
          <span>
            Oferta ainda não configurada: {offerMissing.join(", ")}. Enquanto isso, o site usa o preço padrão do código
            e o link do mensal como fallback.
          </span>
        </p>
      )}

      <form className="mt-4 space-y-5" onSubmit={save}>
        <fieldset>
          <legend className="font-heading text-sm font-bold text-[#533827]">Dados cadastrais</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {cadastralFields.map(({ field, label, type = "text", placeholder, wide }) => (
              <div key={field} className={wide ? "sm:col-span-2" : undefined}>
                <label htmlFor={`legal-${field}`} className="mb-1 block text-xs font-semibold text-[#533827]">
                  {label}
                </label>
                <input
                  id={`legal-${field}`}
                  type={type}
                  className={`${input} w-full`}
                  value={values[field]}
                  placeholder={placeholder}
                  maxLength={
                    field === "address"
                      ? 240
                      : field === "cnpj"
                        ? 20
                        : field === "companyName"
                          ? 160
                          : field === "jurisdiction"
                            ? 120
                            : 254
                  }
                  onChange={(event) => update(field, event.target.value)}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-4">
          <h3 className="font-heading text-sm font-bold text-[#533827]">Oferta e links</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[#533827]/75">
            Alterações aqui valem imediatamente na página de vendas, sem novo build. Os links precisam ser
            <strong> https</strong> e apontar para o checkout de cada plano na Hotmart.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="offer-monthly-price" className="mb-1 block text-xs font-semibold text-[#533827]">
                Preço mensal
              </label>
              <input
                id="offer-monthly-price"
                type="text"
                inputMode="decimal"
                className={`${input} w-full`}
                value={values.priceMonthly}
                placeholder="67,00"
                onChange={(event) => update("priceMonthly", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                {monthlyCents > 0
                  ? `Aparece como ${formatBRL(monthlyCents)} na página.`
                  : "Vazio usa o padrão do código: R$ 67."}
              </p>
            </div>
            <div>
              <label htmlFor="offer-annual-price" className="mb-1 block text-xs font-semibold text-[#533827]">
                Preço anual
              </label>
              <input
                id="offer-annual-price"
                type="text"
                inputMode="decimal"
                className={`${input} w-full`}
                value={values.priceAnnual}
                placeholder="597,00"
                onChange={(event) => update("priceAnnual", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                {annualCents > 0
                  ? `Equivale a ${formatBRL(monthlyFromAnnual(annualCents), { decimals: 2 })} por mês.`
                  : "Vazio usa o padrão do código: R$ 597."}
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3">
            <div>
              <label htmlFor="offer-monthly-url" className="mb-1 block text-xs font-semibold text-[#533827]">
                Link do plano mensal
              </label>
              <input
                id="offer-monthly-url"
                type="url"
                className={`${input} w-full`}
                value={values.checkoutMonthlyUrl}
                placeholder="https://pay.hotmart.com/..."
                onChange={(event) => update("checkoutMonthlyUrl", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="offer-annual-url" className="mb-1 block text-xs font-semibold text-[#533827]">
                Link do plano anual
              </label>
              <input
                id="offer-annual-url"
                type="url"
                className={`${input} w-full`}
                value={values.checkoutAnnualUrl}
                placeholder="https://pay.hotmart.com/..."
                onChange={(event) => update("checkoutAnnualUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Vazio usa o link do mensal, para nenhum botão ficar sem destino.
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3">
            <div>
              <label htmlFor="offer-affiliate-url" className="mb-1 block text-xs font-semibold text-[#533827]">
                Link do programa de afiliados
              </label>
              <input
                id="offer-affiliate-url"
                type="url"
                className={`${input} w-full`}
                value={values.affiliateUrl}
                placeholder="https://app.hotmart.com/..."
                onChange={(event) => update("affiliateUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Usado no botão da página /afiliados. Vazio mostra o contato do suporte no lugar.
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="offer-affiliate-first" className="mb-1 block text-xs font-semibold text-[#533827]">
                Comissão na 1ª cobrança
              </label>
              <input
                id="offer-affiliate-first"
                type="number"
                min={0}
                max={100}
                step={1}
                className={`${input} w-full`}
                value={values.affiliateFirstPercent}
                onChange={(event) => update("affiliateFirstPercent", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="offer-affiliate-recurring" className="mb-1 block text-xs font-semibold text-[#533827]">
                Comissão nas renovações
              </label>
              <input
                id="offer-affiliate-recurring"
                type="number"
                min={0}
                max={100}
                step={1}
                className={`${input} w-full`}
                value={values.affiliateRecurringPercent}
                onChange={(event) => update("affiliateRecurringPercent", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="offer-affiliate-annual" className="mb-1 block text-xs font-semibold text-[#533827]">
                Comissão no anual
              </label>
              <input
                id="offer-affiliate-annual"
                type="number"
                min={0}
                max={100}
                step={1}
                className={`${input} w-full`}
                value={values.affiliateAnnualPercent}
                onChange={(event) => update("affiliateAnnualPercent", event.target.value)}
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-[#533827]/65">
            Percentuais apenas informativos no site. Mantenha iguais aos configurados no Programa de Afiliados da
            Hotmart.
          </p>
        </div>

        <div className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-4">
          <h3 className="font-heading text-sm font-bold text-[#533827]">Configurações do sistema</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[#533827]/75">
            Aplicadas na hora, sem novo build na VPS. Campos vazios usam a variável de ambiente correspondente; a chave
            privada VAPID continua apenas no servidor.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="system-site-url" className="mb-1 block text-xs font-semibold text-[#533827]">
                URL pública do site
              </label>
              <input
                id="system-site-url"
                type="url"
                className={`${input} w-full`}
                value={values.siteUrl}
                placeholder="https://app.clubedopet.com.br"
                onChange={(event) => update("siteUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Usada em metadados, sitemap, robots e links absolutos.
              </p>
            </div>
            <div>
              <label htmlFor="system-store-url" className="mb-1 block text-xs font-semibold text-[#533827]">
                URL da loja
              </label>
              <input
                id="system-store-url"
                type="url"
                className={`${input} w-full`}
                value={values.storeUrl}
                placeholder="https://atelienopet.com.br"
                onChange={(event) => update("storeUrl", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Fallback de compra e link do rodapé.</p>
            </div>
            <div>
              <label htmlFor="system-alert-email" className="mb-1 block text-xs font-semibold text-[#533827]">
                E-mail de alertas operacionais
              </label>
              <input
                id="system-alert-email"
                type="email"
                className={`${input} w-full`}
                value={values.alertEmail}
                placeholder="equipe@seudominio.com.br"
                onChange={(event) => update("alertEmail", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="system-retention" className="mb-1 block text-xs font-semibold text-[#533827]">
                Retenção de localizações (dias)
              </label>
              <input
                id="system-retention"
                type="number"
                min={1}
                max={3650}
                step={1}
                className={`${input} w-full`}
                value={values.sightingRetentionDays}
                onChange={(event) => update("sightingRetentionDays", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Usada pelo script de limpeza de dados.</p>
            </div>
            <div>
              <label htmlFor="system-attribution-retention" className="mb-1 block text-xs font-semibold text-[#533827]">
                Retenção de atribuição (dias)
              </label>
              <input
                id="system-attribution-retention"
                type="number"
                min={30}
                max={3650}
                step={1}
                className={`${input} w-full`}
                value={values.attributionRetentionDays}
                onChange={(event) => update("attributionRetentionDays", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Origem de cadastro, UTMs e código de indicação.</p>
            </div>
            <div>
              <label htmlFor="system-whatsapp-cost" className="mb-1 block text-xs font-semibold text-[#533827]">
                Custo por mensagem de WhatsApp (R$)
              </label>
              <input
                id="system-whatsapp-cost"
                type="text"
                inputMode="decimal"
                className={`${input} w-full`}
                value={values.whatsappCost}
                placeholder="0,00"
                onChange={(event) => update("whatsappCost", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">Custo estimado por mensagem enviada pela API oficial.</p>
            </div>
            <div>
              <label htmlFor="system-whatsapp-budget" className="mb-1 block text-xs font-semibold text-[#533827]">
                Orçamento mensal de WhatsApp (R$)
              </label>
              <input
                id="system-whatsapp-budget"
                type="text"
                inputMode="decimal"
                className={`${input} w-full`}
                value={values.whatsappMonthlyBudget}
                placeholder="0,00"
                onChange={(event) => update("whatsappMonthlyBudget", event.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Deixe 0,00 para não limitar. Ao atingir o orçamento, novos envios ficam bloqueados até o próximo mês.
              </p>
            </div>
            <div>
              <label htmlFor="system-vapid-public" className="mb-1 block text-xs font-semibold text-[#533827]">
                Chave pública VAPID
              </label>
              <input
                id="system-vapid-public"
                type="text"
                className={`${input} w-full`}
                value={values.vapidPublicKey}
                placeholder="BEl62iUYgUivxIkv69yViEuiBIa..."
                onChange={(event) => update("vapidPublicKey", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="system-vapid-subject" className="mb-1 block text-xs font-semibold text-[#533827]">
                Assunto VAPID
              </label>
              <input
                id="system-vapid-subject"
                type="text"
                className={`${input} w-full`}
                value={values.vapidSubject}
                placeholder="mailto:contato@seudominio.com.br"
                onChange={(event) => update("vapidSubject", event.target.value)}
              />
            </div>
          </div>

          <label className="mt-3 flex items-start gap-2 text-sm text-[#533827]">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={values.requirePaidSubscription}
              onChange={(event) => update("requirePaidSubscription", event.target.checked)}
            />
            <span>
              Exigir assinatura ativa para liberar o acesso ao clube.
              <span className="block text-[11px] text-[#533827]/65">
                Quando desligado, contas sem assinatura continuam com acesso pelo cadastro existente.
              </span>
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="club-button club-button-primary" disabled={saving}>
            {saving ? "Salvando…" : "Salvar alterações"}
          </button>
          <button
            type="button"
            className="club-button club-button-secondary"
            disabled={saving}
            onClick={() => setValues(formFromLegalSettings(data.settings))}
          >
            Descartar alterações
          </button>
          {data.settings.updatedAt && (
            <p className="text-xs text-[#533827]/70">
              Última alteração em {formatTime.format(new Date(data.settings.updatedAt))}
              {data.settings.updatedBy ? ` por ${data.settings.updatedBy}` : ""}.
            </p>
          )}
        </div>
      </form>

      <nav
        aria-label="Pré-visualizar páginas"
        className="mt-4 flex flex-wrap gap-3 border-t border-[#533827]/10 pt-3 text-sm"
      >
        {legalPreviewLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#934620] underline"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </section>
  );
}
