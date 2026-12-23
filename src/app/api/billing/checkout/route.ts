import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getLegalSettings } from "@/lib/legal";
import { effectivePriceCents, getPlanById, priceFor } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { mercadopagoConfig, mercadopagoCreateSubscription, mercadopagoProvider } from "@/lib/mercadopago";
import { normalizeReferralCode } from "@/lib/referral";
import { resolveSiteUrl } from "@/lib/site";

const bodySchema = z.object({
  planId: z.string().trim().min(1).max(64),
  interval: z.enum(["month", "year"]),
  referralCode: z.string().max(20).optional().default(""),
});

/**
 * Inicia o checkout de um plano pago. Com o Mercado Pago configurado, cria uma
 * assinatura (preapproval) e devolve o `init_point`.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const plan = await getPlanById(parsed.data.planId);
  if (!plan || plan.status !== "active" || plan.isDefault) {
    return NextResponse.json({ error: "Plano indisponível." }, { status: 404 });
  }
  const price = priceFor(plan, parsed.data.interval);
  if (!price) return NextResponse.json({ error: "Período indisponível para este plano." }, { status: 400 });

  const config = await mercadopagoConfig();
  if (!config) {
    return NextResponse.json({ error: "O pagamento ainda não está configurado." }, { status: 503 });
  }

  const intent = await prisma.billingIntent.create({
    data: {
      userId: user.id,
      planId: plan.id,
      interval: parsed.data.interval,
      referralCode: normalizeReferralCode(parsed.data.referralCode),
      provider: mercadopagoProvider,
    },
  });

  try {
    const siteUrl = resolveSiteUrl(await getLegalSettings());
    const checkout = await mercadopagoCreateSubscription(
      {
        planName: plan.name,
        amountCents: effectivePriceCents(price),
        interval: parsed.data.interval,
        externalReference: intent.id,
        backUrl: `${siteUrl}/app?tab=conta`,
      },
      config.accessToken,
    );
    await prisma.billingIntent.update({ where: { id: intent.id }, data: { externalId: checkout.id } });
    return NextResponse.json({ checkoutUrl: checkout.checkoutUrl, provider: mercadopagoProvider });
  } catch (error) {
    await prisma.billingIntent.delete({ where: { id: intent.id } }).catch(() => undefined);
    console.error("Falha ao criar assinatura no Mercado Pago.", error instanceof Error ? error.message : undefined);
    return NextResponse.json({ error: "Não foi possível iniciar o pagamento." }, { status: 502 });
  }
}
