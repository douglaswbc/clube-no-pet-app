import { prisma } from "@/lib/prisma";
import { hashActivationCode } from "@/lib/tags";

export interface ActivatedTag {
  id: string;
  status: string;
  petId: string | null;
  publicToken: string;
  pet: { id: string; name: string } | null;
}

export type TagActivationResult =
  | { tag: ActivatedTag }
  | { error: string; status: 404 | 409 };

const preActiveStatuses = ["generated", "in_production", "available", "distributed", "sold", "activated", "linked"];
const unusableStatuses = ["blocked", "revoked", "replaced"];

/**
 * Ativa e vincula uma tag ao pet do próprio titular, validando o código de
 * ativação. O claim é atômico (`updateMany` condicional): duas contas com o
 * mesmo código não conseguem vincular a tag ao mesmo tempo.
 */
export async function activateTagForUser(
  userId: string,
  input: { code: string; petId: string }
): Promise<TagActivationResult> {
  const codeHash = hashActivationCode(input.code);

  return prisma.$transaction(async (tx) => {
    const pet = await tx.pet.findFirst({ where: { id: input.petId, userId }, select: { id: true, name: true } });
    if (!pet) return { error: "Pet não encontrado.", status: 404 as const };

    const tag = await tx.tag.findFirst({ where: { activationCodeHash: codeHash } });
    if (!tag) {
      return { error: "Código de ativação inválido. Confira o código e tente novamente.", status: 404 as const };
    }

    if (tag.ownerUserId && tag.ownerUserId !== userId) {
      return { error: "Esta tag já pertence a outra conta. Para transferência, peça suporte.", status: 409 as const };
    }
    if (unusableStatuses.includes(tag.status)) {
      return { error: "Esta tag não pode ser ativada porque está bloqueada, substituída ou revogada.", status: 409 as const };
    }
    if (!preActiveStatuses.includes(tag.status)) {
      return { error: "Esta tag não pode ser vinculada neste estado.", status: 409 as const };
    }

    const claimed = await tx.tag.updateMany({
      where: {
        id: tag.id,
        activationCodeHash: codeHash,
        status: { in: preActiveStatuses },
        OR: [{ ownerUserId: null }, { ownerUserId: userId }],
      },
      data: {
        status: "linked",
        ownerUserId: userId,
        petId: pet.id,
        activatedAt: tag.activatedAt ?? new Date(),
        linkedAt: new Date(),
      },
    });
    if (claimed.count !== 1) {
      return { error: "Não foi possível vincular esta tag. Ela pode ter sido vinculada por outra conta.", status: 409 as const };
    }

    await tx.tagEvent.create({
      data: {
        tagId: tag.id,
        type: "linked_by_owner",
        actorType: "user",
        actorId: userId,
        summary: "Tag vinculada ao pet " + pet.name + " pelo tutor (código de ativação validado).",
      },
    });

    if (!tag.activatedAt) {
      // Registra a origem de ativação apenas com dados agregados: campanha,
      // código de indicação e lote/parceiro da tag. Nenhum dado pessoal.
      const lead = await tx.acquisitionLead.findFirst({
        where: { userId },
        select: { source: true, medium: true, code: true, campaignId: true, partnerId: true },
      });
      await tx.tagEvent.create({
        data: {
          tagId: tag.id,
          type: "activated_by_owner",
          actorType: "user",
          actorId: userId,
          summary: "Tag ativada pelo tutor.",
          metadata: JSON.stringify({
            attribution: lead
              ? {
                  source: lead.source,
                  medium: lead.medium,
                  code: lead.code,
                  campaignId: lead.campaignId,
                  partnerId: lead.partnerId,
                }
              : null,
            tag: { partnerName: tag.partnerName, batchId: tag.batchId, kind: tag.kind },
          }),
        },
      });
    }

    const updated = await tx.tag.findUnique({
      where: { id: tag.id },
      select: { id: true, status: true, petId: true, publicToken: true, pet: { select: { id: true, name: true } } },
    });
    if (!updated) return { error: "Tag não encontrada após vinculação.", status: 404 as const };
    return { tag: updated };
  });
}
