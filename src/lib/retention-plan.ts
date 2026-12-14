import type { NotificationCategory } from "@/lib/notification-preferences";

/**
 * Planejamento puro dos lembretes de retenção.
 *
 * Mantido separado da execução (que usa banco e envio) para permitir testes
 * determinísticos e revisar as regras sem tocar em dados reais.
 *
 * Regras:
 * - No máximo um lembrete por conta em cada execução.
 * - Uma única chave de deduplicação por conta/mês limita o total a um lembrete
 *   mensal, mesmo quando o tipo escolhido muda.
 * - Só usamos dados reais do tutor: nada de gamificação, pontos ou pressão.
 * - Nenhum lembrete incentiva uso desnecessário de medicamentos ou consultas.
 * - Lembretes de saúde não substituem avaliação veterinária.
 */

const dayMs = 24 * 60 * 60 * 1000;

export interface RetentionPetSignals {
  id: string;
  name: string;
  birthDate: string;
  weight: string;
  emergencyPhone: string;
  tags: string[];
  vaccinations: number;
  weights: number;
}

export interface RetentionSignals {
  userId: string;
  nome: string;
  email: string;
  subscriptionRenewsAt: Date | null;
  pets: RetentionPetSignals[];
  benefitsAvailable: number;
  redemptions: number;
}

export interface RetentionNudge {
  key: string;
  category: NotificationCategory;
  kind: "transactional" | "promotional" | "essential";
  templateKey: string;
  title: string;
  body: string;
  url: string;
  variables: Record<string, string>;
  dedupeKey: string;
}

function monthKey(now: Date) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(date);
}

/**
 * Escolhe o lembrete mais útil para a conta. A ordem prioriza compromissos
 * (renovação), depois identificação, cadastro, histórico e benefícios.
 */
export function planRetentionNudge(signals: RetentionSignals, now = new Date()): RetentionNudge | null {
  const suffix = monthKey(now);
  // Uma única chave por conta/mês garante no máximo um lembrete mensal,
  // mesmo que o tipo escolhido mude conforme os dados evoluem.
  const accountKey = `retention:${signals.userId}:${suffix}`;

  if (signals.subscriptionRenewsAt) {
    const diff = signals.subscriptionRenewsAt.getTime() - now.getTime();
    if (diff >= 0 && diff <= 7 * dayMs) {
      const data = formatDate(signals.subscriptionRenewsAt);
      return {
        key: "renewal",
        category: "subscription",
        kind: "transactional",
        templateKey: "subscription_renewal",
        title: "Sua assinatura do Clube Nó Pet renova em breve",
        body: `Seu plano renova em ${data}. Se precisar revisar os dados de pagamento, abra sua conta.`,
        url: "/app?tab=conta",
        variables: { nome: signals.nome, email: signals.email, plano: "Clube Nó Pet", data, link: "/app?tab=conta" },
        dedupeKey: accountKey,
      };
    }
  }

  const petWithoutTag = signals.pets.find((pet) => pet.tags.length === 0);
  const petWithBlockedTag = signals.pets.find((pet) =>
    pet.tags.some((status) => ["blocked", "revoked", "replaced"].includes(status))
  );
  const identification = petWithoutTag ?? petWithBlockedTag;
  if (identification) {
    const blocked = petWithBlockedTag === identification;
    const body = blocked
      ? `A identificação de ${identification.name} está indisponível porque a tag foi bloqueada, substituída ou revogada. Revise a tag na sua conta.`
      : `A identificação de ${identification.name} ainda não tem uma tag vinculada. Ative a tag para facilitar o contato caso o pet se perca.`;
    const url = `/app?tab=rg&petId=${encodeURIComponent(identification.id)}`;
    return {
      key: "identification",
      category: "sighting",
      kind: "transactional",
      templateKey: "retention_identification",
      title: `Revise a identificação de ${identification.name}`,
      body,
      url,
      variables: { nome: signals.nome, email: signals.email, pet: identification.name, detalhe: body, link: url },
      dedupeKey: accountKey,
    };
  }

  const incomplete = signals.pets.find(
    (pet) => !pet.birthDate.trim() || !pet.weight.trim() || !pet.emergencyPhone.trim()
  );
  if (incomplete) {
    const missing = [
      !incomplete.birthDate.trim() ? "data de nascimento" : "",
      !incomplete.weight.trim() ? "peso" : "",
      !incomplete.emergencyPhone.trim() ? "telefone de emergência" : "",
    ].filter(Boolean);
    const body = `Faltam dados de ${incomplete.name}: ${missing.join(", ")}. Perfis completos ajudam quem encontra o pet a entrar em contato.`;
    const url = `/app?tab=rg&petId=${encodeURIComponent(incomplete.id)}`;
    return {
      key: "profile",
      category: "support",
      kind: "transactional",
      templateKey: "retention_profile",
      title: `Complete o perfil de ${incomplete.name}`,
      body,
      url,
      variables: { nome: signals.nome, email: signals.email, pet: incomplete.name, detalhe: body, link: url },
      dedupeKey: accountKey,
    };
  }

  const emptyHistory = signals.pets.find((pet) => pet.vaccinations === 0 && pet.weights === 0);
  if (emptyHistory) {
    const body = `O histórico de saúde de ${emptyHistory.name} ainda está vazio. Registrar vacinas, pesos e consultas ajuda a acompanhar os cuidados ao longo do tempo.`;
    const url = "/app?tab=saude";
    return {
      key: "health_history",
      category: "health",
      kind: "transactional",
      templateKey: "retention_health_history",
      title: `Mantenha o histórico de ${emptyHistory.name} atualizado`,
      body: `${body} Este aviso não substitui a avaliação de um médico-veterinário.`,
      url,
      variables: {
        nome: signals.nome,
        email: signals.email,
        pet: emptyHistory.name,
        detalhe: body,
        link: url,
      },
      dedupeKey: accountKey,
    };
  }

  if (signals.benefitsAvailable > 0 && signals.redemptions === 0) {
    const body = `Há ${signals.benefitsAvailable} benefício(s) ativo(s) no Clube. Confira as regras e veja se algum faz sentido para você.`;
    const url = "/app?tab=beneficios";
    return {
      key: "benefits",
      category: "benefits",
      kind: "transactional",
      templateKey: "benefit_available",
      title: "Benefícios disponíveis no Clube Nó Pet",
      body,
      url,
      variables: { nome: signals.nome, email: signals.email, detalhe: body, link: url },
      dedupeKey: accountKey,
    };
  }

  return null;
}
