/**
 * Modelo de URL do app do tutor.
 *
 * Formato canônico:
 * /app?tab=pets&petId=...&petSection=vacinas
 * /app?tab=conta&contaSection=planos
 * /app?tab=clube&clubeSection=petiscos
 *
 * Aliases legados continuam aceitos: tab=rg, tab=passeio, tab=petiscos e
 * section= (interpretado conforme a aba: conta ou pets).
 */

export type AppTabId = "inicio" | "pets" | "saude" | "clube" | "conta" | "beneficios";
export type ClubeSection = "passeio" | "petiscos";

export interface AppRouteState {
  tab: AppTabId;
  petId?: string;
  petSection?: string;
  contaSection?: string;
  clubeSection?: ClubeSection;
}

const contaSections = ["geral", "planos", "indicacoes", "notificacoes", "seguranca"];

export function parseAppRoute(search: string | URLSearchParams): AppRouteState {
  const params = typeof search === "string" ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search) : search;
  const rawTab = (params.get("tab") || "").trim().toLowerCase();
  const section = (params.get("section") || "").trim();
  const petSectionParam = (params.get("petSection") || "").trim();
  const contaSectionParam = (params.get("contaSection") || "").trim();
  const clubeSectionParam = (params.get("clubeSection") || "").trim().toLowerCase();

  let tab: AppTabId = "inicio";
  let clubeSection: ClubeSection | undefined;
  if (rawTab === "saude") tab = "saude";
  else if (rawTab === "conta") tab = "conta";
  else if (rawTab === "rg" || rawTab === "pets") tab = "pets";
  else if (rawTab === "beneficios") tab = "beneficios";
  else if (rawTab === "passeio" || rawTab === "petiscos" || rawTab === "clube") {
    tab = "clube";
    clubeSection = rawTab === "petiscos" ? "petiscos" : rawTab === "passeio" ? "passeio" : undefined;
  }
  if (clubeSectionParam === "passeio" || clubeSectionParam === "petiscos") clubeSection = clubeSectionParam;

  const upgrade = params.get("upgrade") === "1";
  const contaSection = upgrade
    ? "planos"
    : contaSectionParam || (rawTab === "conta" && section ? section : undefined);
  const petSection = petSectionParam || ((rawTab === "pets" || rawTab === "rg") && section ? section : undefined);
  const petId = (params.get("petId") || "").trim() || undefined;

  return {
    tab,
    ...(petId ? { petId } : {}),
    ...(petSection ? { petSection } : {}),
    ...(contaSection && contaSections.includes(contaSection) ? { contaSection } : {}),
    ...(clubeSection ? { clubeSection } : {}),
  };
}

export function buildAppRoute(state: AppRouteState): string {
  const params = new URLSearchParams();
  params.set("tab", state.tab);
  if (state.tab === "pets" && state.petId) params.set("petId", state.petId);
  if (state.tab === "pets" && state.petSection) params.set("petSection", state.petSection);
  if (state.tab === "conta" && state.contaSection && state.contaSection !== "geral") {
    params.set("contaSection", state.contaSection);
  }
  if (state.tab === "clube" && state.clubeSection && state.clubeSection !== "passeio") {
    params.set("clubeSection", state.clubeSection);
  }
  return params.toString();
}

/** Destino pós-login seguro: apenas caminho interno, sem open redirect. */
export function resolveSafeNext(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return undefined;
  try {
    const url = new URL(trimmed, "https://clube.local");
    // Só aceita rotas do próprio app/site, nunca /api (evita bounce para endpoints).
    if (url.pathname.startsWith("/api/")) return undefined;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return undefined;
  }
}
