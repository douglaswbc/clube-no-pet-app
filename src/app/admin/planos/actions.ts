"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { featureKeys, protectedFreeFeatures } from "@/lib/features";
import { prisma } from "@/lib/prisma";

const planSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500),
  status: z.enum(["active", "draft", "archived"]),
  visibility: z.enum(["public", "private"]),
  sortOrder: z.coerce.number().int().min(0).max(999),
  petLimit: z.coerce.number().int().min(1).max(1000),
  tutorLimit: z.coerce.number().int().min(1).max(100),
  storageMb: z.coerce.number().int().min(0).max(100_000),
});

/** Mantém a aba do plano selecionada depois de uma ação de servidor. */
function planRedirect(planId: string | null | undefined, ok: boolean) {
  const params = new URLSearchParams(ok ? { salvo: "1" } : { erro: "1" });
  if (planId) params.set("plano", planId);
  return "/admin/planos?" + params.toString();
}

export async function savePlan(form: FormData) {
  const admin = await getAdminSession("plans.write");
  if (!admin) redirect("/admin");
  const parsed = planSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(planRedirect(String(form.get("id") || ""), false));
  const { id, ...settings } = parsed.data;
  const saved = await prisma.$transaction(async (tx) => {
    const plan = await tx.plan.findUnique({ where: { id } });
    if (!plan || (plan.isDefault && (settings.status !== "active" || settings.visibility !== "public"))) return false;
    await tx.plan.update({
      where: { id },
      data: { ...settings, highlight: form.has("highlight"), version: { increment: 1 } },
    });
    for (const featureKey of featureKeys) {
      const enabled = form.getAll("features").includes(featureKey)
        || protectedFreeFeatures.includes(featureKey);
      await tx.planFeature.upsert({
        where: { planId_featureKey: { planId: id, featureKey } },
        create: { planId: id, featureKey, enabled },
        update: { enabled },
      });
    }
    await tx.adminAuditLog.create({
      data: {
        adminEmail: admin.email, action: "plan_updated", targetType: "plan", targetId: id,
        summary: `Atualizou as condições do plano ${settings.name}.`,
      },
    });
    return true;
  });
  redirect(planRedirect(id, saved));
}

const optionalDate = z.union([z.literal(""), z.iso.date()]);
const optionalCents = z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1).max(10_000_000)]);
const priceSchema = z.object({
  id: z.string().min(1).max(100),
  amountCents: z.coerce.number().int().min(1).max(10_000_000),
  promotionalAmountCents: optionalCents,
  starts: optionalDate,
  ends: optionalDate,
  providerProductId: z.string().regex(/^[1-9]\d{0,19}$/).or(z.literal("")),
  providerOfferCode: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).or(z.literal("")),
  checkoutUrl: z.string().max(500).regex(/^https:\/\/pay\.hotmart\.com\//i).url().or(z.literal("")),
});

export async function savePlanPrice(form: FormData) {
  const admin = await getAdminSession("plans.write");
  if (!admin) redirect("/admin");
  const parsed = priceSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/planos?erro=1");
  const { id, starts, ends, ...settings } = parsed.data;
  if ((starts && ends && starts > ends) ||
      (settings.promotionalAmountCents !== null && settings.promotionalAmountCents >= settings.amountCents) ||
      (Boolean(settings.providerProductId) !== Boolean(settings.providerOfferCode)) ||
      (settings.checkoutUrl && !settings.providerOfferCode)) redirect("/admin/planos?erro=1");

  let targetPlanId: string | undefined;
  const saved = await prisma.$transaction(async (tx) => {
    const existing = await tx.planPrice.findUnique({ where: { id }, include: { plan: true } });
    if (!existing || existing.plan.isDefault || existing.provider !== "hotmart") return false;
    targetPlanId = existing.planId;
    const latest = await tx.planPrice.findFirst({where:{planId:existing.planId,interval:existing.interval},orderBy:[{version:"desc"},{createdAt:"desc"}]});
    if (latest?.id !== existing.id) return false;
    if (settings.providerOfferCode && await tx.planPrice.findFirst({
      where: {
        provider: "hotmart", providerProductId: settings.providerProductId, providerOfferCode: settings.providerOfferCode,
        OR: [{ planId: { not: existing.planId } }, { interval: { not: existing.interval } }],
      },
      select: { id: true },
    })) return false;
    await tx.planPrice.update({ where: { id }, data: { active: false } });
    await tx.planPrice.create({
      data: {
        ...settings,
        active: existing.active,
        planId: existing.planId,
        interval: existing.interval,
        provider: existing.provider,
        version: existing.version + 1,
        promotionStartsAt: starts ? new Date(`${starts}T00:00:00-03:00`) : null,
        promotionEndsAt: ends ? new Date(`${ends}T23:59:59.999-03:00`) : null,
      },
    });
    await tx.adminAuditLog.create({
      data: {
        adminEmail: admin.email, action: "plan_price_versioned", targetType: "plan", targetId: existing.planId,
        summary: `Atualizou a oferta ${existing.interval === "month" ? "mensal" : "anual"} do plano ${existing.plan.name}.`,
      },
    });
    return true;
  });
  redirect(planRedirect(targetPlanId, saved));
}

const newPlanSchema = z.object({
  name:z.string().trim().min(2).max(100),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(80),
  sourceId:z.string().max(100).default(""),reason:z.string().trim().min(10).max(300),
});
export async function createPlan(form: FormData) {
  const admin=await getAdminSession("plans.write");if(!admin)redirect("/admin/seguranca");
  const parsed=newPlanSchema.safeParse(Object.fromEntries(form));if(!parsed.success)redirect("/admin/planos?erro=1");
  const values=parsed.data;
  let createdPlanId: string | undefined;
  try {
    await prisma.$transaction(async tx=>{
      const source=values.sourceId?await tx.plan.findUnique({where:{id:values.sourceId},include:{features:true}}):null;
      if(values.sourceId&&!source)throw Error("Plano de origem indisponível.");
      const plan=await tx.plan.create({data:{
        name:values.name,slug:values.slug,status:"draft",visibility:"private",description:source?.description??"",petLimit:source?.petLimit??1,tutorLimit:source?.tutorLimit??1,storageMb:source?.storageMb??50,
        features:{create:featureKeys.map(featureKey=>({featureKey,enabled:protectedFreeFeatures.includes(featureKey)||Boolean(source?.features.find(feature=>feature.featureKey===featureKey)?.enabled)}))},
        prices:{create:["month","year"].map(interval=>({interval,amountCents:0,active:false,provider:"hotmart"}))},
      }});
      createdPlanId=plan.id;
      await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:source?"plan_duplicated":"plan_created",targetType:"plan",targetId:plan.id,summary:`Criou rascunho de plano sem ofertas externas. Motivo: ${values.reason}`}});
    });
  } catch {redirect("/admin/planos?erro=1");}
  redirect(planRedirect(createdPlanId, true));
}

export async function setOfferAvailability(form: FormData) {
  const admin=await getAdminSession("plans.write");if(!admin)redirect("/admin/seguranca");
  const id=String(form.get("id")||"");const reason=String(form.get("reason")||"").trim();
  if(reason.length<10||reason.length>300)redirect("/admin/planos?erro=1");
  let targetPlanId: string | undefined;
  const saved=await prisma.$transaction(async tx=>{
    const price=await tx.planPrice.findUnique({where:{id},include:{plan:true}});
    if(!price||price.plan.isDefault)return false;
    targetPlanId=price.planId;
    const latest=await tx.planPrice.findFirst({where:{planId:price.planId,interval:price.interval},orderBy:[{version:"desc"},{createdAt:"desc"}]});
    if(latest?.id!==id || (!price.active && (price.amountCents<=0 || !price.checkoutUrl || !price.providerProductId || !price.providerOfferCode)))return false;
    const {id:oldId,createdAt,updatedAt,plan,...copy}=price;
    await tx.planPrice.updateMany({where:{planId:price.planId,interval:price.interval,active:true},data:{active:false}});
    await tx.planPrice.create({data:{...copy,active:!price.active,version:price.version+1}});
    await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:"plan_offer_availability",targetType:"plan",targetId:price.planId,summary:`${price.active?"Desativou":"Ativou"} oferta ${price.interval}. Motivo: ${reason}`}});
    return true;
  });
  redirect(planRedirect(targetPlanId,saved));
}
