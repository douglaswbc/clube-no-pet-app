import type { Metadata } from "next";
import Link from "next/link";
import { canAdmin } from "@/lib/admin-permissions";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { featureCatalog, featureKeys, protectedFreeFeatures } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import AdminTabs from "@/components/admin/AdminTabs";
import SlugNameFields from "@/components/admin/SlugNameFields";
import ConfirmSubmitButton from "@/components/admin/ConfirmSubmitButton";
import { savePlan, savePlanPrice, createPlan, setOfferAvailability } from "./actions";

export const metadata: Metadata = {
  title: "Planos e ofertas | Administração",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
const inputClass = "mt-1 block w-full rounded-lg border border-[#533827]/25 bg-white px-2 py-1.5";
const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });
const planStatusLabels: Record<string, string> = { active: "Ativo", draft: "Rascunho", archived: "Arquivado" };

export default async function AdminPlansPage({
  searchParams,
}: { searchParams: Promise<{ salvo?: string; erro?: string; plano?: string }> }) {
  const admin = await getAdminSession("plans.read");
  if (!admin) redirect("/admin");
  const [params, plans] = await Promise.all([
    searchParams,
    prisma.plan.findMany({
      orderBy: { sortOrder: "asc" },
      include: { features: true, prices: { orderBy: [{ version: "desc" },{createdAt:"desc"}] }, _count:{select:{subscriptions:true,grants:true}} },
    }),
  ]);
  const canWrite = canAdmin(admin.role, "plans.write");

  const tabItems = plans.map((plan) => ({
    id: plan.id,
    label: (
      <span className="flex items-center gap-2">
        <span>{plan.name}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
            plan.status === "active" ? "bg-[#8C9A76]/20 text-[#3F4A31]" : "bg-[#533827]/10 text-[#533827]/75"
          }`}
        >
          {planStatusLabels[plan.status] ?? plan.status}
        </span>
      </span>
    ),
    content: (
      <fieldset disabled={!canWrite} className="space-y-4">
        <section className="rounded-2xl border border-[#533827]/15 bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-heading text-xl font-bold">{plan.name}</h2>
              <p className="mt-1 text-sm text-[#533827]/80">
                {plan._count.subscriptions} contratos vinculados · {plan._count.grants} concessões registradas ·{" "}
                {plan.petLimit} {plan.petLimit === 1 ? "pet" : "pets"} · {plan.tutorLimit}{" "}
                {plan.tutorLimit === 1 ? "responsável" : "responsáveis"}
              </p>
            </div>
            {plan.isDefault && (
              <span className="rounded-full bg-[#C86432]/15 px-3 py-1 text-xs font-bold text-[#773719]">
                Plano padrão
              </span>
            )}
          </div>

          <form action={savePlan} className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <input type="hidden" name="id" value={plan.id} />
            <label>Nome <input name="name" className={inputClass} defaultValue={plan.name} required maxLength={100} /></label>
            <label>Descrição <input name="description" className={inputClass} defaultValue={plan.description} maxLength={500} /></label>
            <label>Status
              <select name="status" className={inputClass} defaultValue={plan.status}>
                <option value="active">Ativo</option>
                {!plan.isDefault && <><option value="draft">Rascunho</option><option value="archived">Arquivado</option></>}
              </select>
            </label>
            <label>Visibilidade
              <select name="visibility" className={inputClass} defaultValue={plan.visibility}>
                <option value="public">Público</option>
                {!plan.isDefault && <option value="private">Privado</option>}
              </select>
            </label>
            <label>Ordem <input name="sortOrder" type="number" className={inputClass} defaultValue={plan.sortOrder} min={0} max={999} required /><span className="block text-xs font-normal text-[#533827]/70">Ordem comercial: Essencial primeiro; entre os pagos, ordem crescente define upgrade/downgrade.</span></label>
            <label>Limite de pets <input name="petLimit" type="number" className={inputClass} defaultValue={plan.petLimit} min={1} max={1000} required /></label>
            <label>Limite de responsáveis <input name="tutorLimit" type="number" className={inputClass} defaultValue={plan.tutorLimit} min={1} max={100} required /></label>
            <label>Armazenamento em MB <input name="storageMb" type="number" className={inputClass} defaultValue={plan.storageMb} min={0} max={100000} required /></label>
            <label className="sm:col-span-2"><input name="highlight" type="checkbox" defaultChecked={plan.highlight} /> Destacar plano</label>
            <fieldset className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
              <legend className="mb-2 font-semibold">Permissões</legend>
              {featureKeys.map((key) => (
                <label key={key} className="flex items-center gap-2">
                  <input name="features" type="checkbox" value={key}
                    disabled={protectedFreeFeatures.includes(key)}
                    defaultChecked={plan.features.some((feature) => feature.featureKey === key && feature.enabled)} />
                  {featureCatalog[key].label}
                </label>
              ))}
            </fieldset>
            <button className="club-button club-button-primary justify-self-start" type="submit">Salvar plano</button>
          </form>

          {!plan.isDefault && plan.prices.filter((price,index,all)=>all.findIndex(item=>item.interval===price.interval)===index).map((price) => (
            <div key={price.id}>
            <form key={price.id} action={savePlanPrice} className="mt-5 grid gap-3 border-t border-[#533827]/10 pt-4 text-sm sm:grid-cols-2">
              <h3 className="font-semibold sm:col-span-2">{price.interval === "month" ? "Oferta mensal" : "Oferta anual"} · {price.active?"Ativa":"Desativada"}</h3>
              <input type="hidden" name="id" value={price.id} />
              <label>Preço em centavos <input name="amountCents" type="number" className={inputClass} defaultValue={price.amountCents} min={1} required /></label>
              <label>Preço promocional em centavos <input name="promotionalAmountCents" type="number" className={inputClass} defaultValue={price.promotionalAmountCents ?? ""} min={1} /></label>
              <label>Início da promoção <input name="starts" type="date" className={inputClass} defaultValue={price.promotionStartsAt ? dateFormat.format(price.promotionStartsAt) : ""} /></label>
              <label>Fim da promoção <input name="ends" type="date" className={inputClass} defaultValue={price.promotionEndsAt ? dateFormat.format(price.promotionEndsAt) : ""} /></label>
              <ConfirmSubmitButton className="club-button club-button-secondary justify-self-start" title="Criar nova versão do preço?" description="A versão atual será desativada e estas condições passam a valer para novas assinaturas. Assinaturas existentes mantêm o preço contratado." confirmLabel="Criar nova versão">Salvar nova versão da oferta</ConfirmSubmitButton>
            </form>
            <form action={setOfferAvailability} className="mt-3 flex flex-wrap items-end gap-2 text-sm">
              <input type="hidden" name="id" value={price.id}/><label>Justificativa para {price.active?"desativar":"ativar"}<input className={`${inputClass} min-w-60`} name="reason" required minLength={10} maxLength={300}/></label>
              <ConfirmSubmitButton className="club-button club-button-secondary" title={price.active?"Desativar oferta?":"Ativar oferta?"} description={price.active?"A oferta sai de venda para novas assinaturas. Contratos existentes não são alterados.":"A oferta volta a ficar disponível para novas assinaturas."} confirmLabel={price.active?"Desativar":"Ativar"} danger={price.active}>{price.active?"Desativar oferta":"Ativar oferta"}</ConfirmSubmitButton>
            </form></div>
          ))}
        </section>
      </fieldset>
    ),
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-bold">Planos e ofertas</h1>
          <p className="mt-1 text-sm text-[#533827]/75">
            Cada aba reúne as condições e ofertas de um plano. Alterações geram versão e ficam na auditoria.
          </p>
        </div>
        <Link href="/admin" className="text-sm font-bold text-[#934620] underline">Voltar à administração</Link>
      </div>

      {params.salvo && (
        <p role="status" className="rounded-xl border border-[#8C9A76]/40 bg-[#8C9A76]/10 p-3 text-sm">
          Alterações salvas.
        </p>
      )}
      {params.erro && (
        <p role="alert" className="rounded-xl border border-[#C86432]/40 bg-[#F8ECE3] p-3 text-sm text-[#773719]">
          Confira os dados e se o código de oferta já está associado a outro plano ou período.
        </p>
      )}

      {plans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#533827]/25 bg-white p-6 text-sm">
          Nenhum plano cadastrado. Inicialize o catálogo com <code className="font-mono">npm run db:seed-plans</code>.
        </p>
      ) : (
        <AdminTabs items={tabItems} label="Planos cadastrados" initialId={params.plano} />
      )}

      {canWrite && (
        <details open={plans.length === 0} className="rounded-2xl border border-[#533827]/15 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-heading text-xl font-bold">Criar ou duplicar plano</summary>
          <form action={createPlan} className="mt-3 grid gap-3 sm:grid-cols-2">
            <SlugNameFields inputClass={inputClass} />
            <label>Copiar permissões de
              <select className={inputClass} name="sourceId">
                <option value="">Novo plano com identificação essencial</option>
                {plans.map(plan=><option key={plan.id} value={plan.id}>{plan.name}</option>)}
              </select>
            </label>
            <label>Justificativa<input className={inputClass} name="reason" required minLength={10} maxLength={300}/></label>
            <button className="club-button club-button-primary justify-self-start">Criar rascunho</button>
          </form>
        </details>
      )}
    </div>
  );
}
