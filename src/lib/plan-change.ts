import type { PlanView } from "@/lib/plans";

export type PlanChangeKind = "subscribe" | "upgrade" | "downgrade" | "to_free" | "same" | "invalid";

/**
 * Ordem comercial dos planos: o padrão (Essencial) vale 0 e os planos pagos
 * seguem a ordem cadastrada (`sortOrder`). É essa ordem que distingue
 * upgrade de downgrade entre Proteção Plus e Família Pet.
 */
export function planRank(plans: PlanView[], plan: PlanView): number {
  if (plan.isDefault) return 0;
  const paid = plans
    .filter((item) => !item.isDefault && item.status === "active")
    .sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  const index = paid.findIndex((item) => item.id === plan.id);
  return index >= 0 ? index + 1 : Math.max(1, plan.sortOrder);
}

export function classifyPlanChange(input: {
  plans: PlanView[];
  currentPlan: PlanView | null;
  targetPlan: PlanView | null;
  hasActiveSubscription: boolean;
}): PlanChangeKind {
  const { plans, currentPlan, targetPlan, hasActiveSubscription } = input;
  if (!targetPlan || targetPlan.status !== "active") return "invalid";
  if (currentPlan && currentPlan.id === targetPlan.id) return "same";
  if (targetPlan.isDefault) return hasActiveSubscription ? "to_free" : "same";
  if (!hasActiveSubscription || !currentPlan) return "subscribe";
  const currentRank = planRank(plans, currentPlan);
  const targetRank = planRank(plans, targetPlan);
  if (targetRank > currentRank) return "upgrade";
  if (targetRank < currentRank) return "downgrade";
  return "invalid";
}
