"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { confirmAction } from "@/components/ConfirmDialog";
import {
  IdCard,
  HeartPulse,
  Footprints,
  Cookie,
  LogOut,
  ExternalLink,
  Sparkles,
  UserRound,
  AlertTriangle,
  ArrowRight,
  Home,
  PawPrint,
  BookOpen,
  Gift,
  MoreHorizontal,
  Download,
} from "lucide-react";
import { buildAppRoute, parseAppRoute, type AppRouteState, type AppTabId } from "@/lib/app-route";
import { useInstallPrompt } from "@/lib/use-install-prompt";
import RgPetTab, { type Pet } from "@/components/tabs/RgPetTab";
import SaudeTab from "@/components/tabs/SaudeTab";
import PasseioTab from "@/components/tabs/PasseioTab";
import PetiscosTab from "@/components/tabs/PetiscosTab";
import BeneficiosTab from "@/components/tabs/BeneficiosTab";
import ContaTab from "@/components/tabs/ContaTab";

import { notify } from "@/lib/toast";
import { needsTermsAcceptance } from "@/lib/terms";

export interface SessionUser {
  id: string;
  email: string;
  nome: string;
  membership?: { allowed: boolean; label: string };
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
}

type TabId = AppTabId;

const tabLabels: Record<TabId, string> = {
  inicio: "Início",
  pets: "Meus pets",
  saude: "Saúde",
  clube: "Clube",
  conta: "Conta",
  beneficios: "Benefícios",
};

interface ClubeNoPetAppProps {
  initialUser: SessionUser | null;
  initialTab?: string;
  initialPetId?: string;
  initialRgSection?: string;
  initialRoute?: AppRouteState;
  storeUrl: string;
  showPlans?: boolean;
}

interface ReminderSummary {
  reminders: { pending: number; overdue: number; today: number; nextSevenDays: number };
  pets: { total: number; lost: number };
}

export default function ClubeNoPetApp({
  initialUser,
  initialTab,
  initialPetId,
  initialRgSection,
  initialRoute: initialRouteProp,
  storeUrl,
  showPlans,
}: ClubeNoPetAppProps) {
  const [initialRoute] = useState<AppRouteState>(() => {
    if (initialRouteProp) return initialRouteProp;
    const params = new URLSearchParams();
    if (initialTab) params.set("tab", initialTab);
    if (initialPetId) params.set("petId", initialPetId);
    if (initialRgSection) params.set("section", initialRgSection);
    return parseAppRoute(params);
  });
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    initialUser?.membership?.allowed === false ? "conta" : initialRoute.tab,
  );
  const [clubeSection, setClubeSection] = useState<"passeio" | "petiscos">(
    initialRoute.clubeSection ?? "passeio",
  );
  const [petSection, setPetSection] = useState(initialRoute.petSection ?? "");
  const [contaSection, setContaSection] = useState(initialRoute.contaSection ?? "geral");
  const [moreOpen, setMoreOpen] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const moreDialogRef = useRef<HTMLDialogElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const { canInstall, install } = useInstallPrompt();

  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPetId, setSelectedPetId] = useState<string>("");
  const [reminderDraftPetId, setReminderDraftPetId] = useState("");
  const [healthFilterPetId, setHealthFilterPetId] = useState("");
  const [checklistProgress, setChecklistProgress] = useState<
    Record<string, boolean>
  >({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(Boolean(initialUser));
  const [dataError, setDataError] = useState("");
  const [summary, setSummary] = useState<ReminderSummary>();
  const [formDirty, setFormDirty] = useState(false);
  const [acceptingTerms, setAcceptingTerms] = useState(false);

  // Registra o Service Worker e avisa quando há uma versão nova. A troca só
  // acontece depois da confirmação do usuário, evitando misturar o HTML antigo
  // com os arquivos estáticos novos durante a sessão.
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let registration: ServiceWorkerRegistration | undefined;
    let reloading = false;
    let prompted = false;

    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    const promptUpdate = async (worker: ServiceWorker) => {
      if (prompted) return;
      prompted = true;
      const confirmed = await confirmAction({
        title: "Nova versão disponível",
        description: "Atualize para usar a versão mais recente do Clube Nó Pet. A página será recarregada.",
        confirmLabel: "Atualizar agora",
        cancelLabel: "Depois",
      });
      if (confirmed) worker.postMessage({ type: "SKIP_WAITING" });
      else prompted = false;
    };

    const watchWorker = (worker: ServiceWorker | null) => {
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          promptUpdate(worker);
        }
      });
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js")
      .then((registered) => {
        registration = registered;
        watchWorker(registered.installing);
        if (registered.waiting && navigator.serviceWorker.controller) promptUpdate(registered.waiting);
        registered.addEventListener("updatefound", () => watchWorker(registered.installing));
        registered.update().catch(() => undefined);
      })
      .catch(() => {
        // Contextos sem suporte ou bloqueados pelo navegador.
      });

    const checkForUpdate = () => {
      if (document.visibilityState === "visible") registration?.update().catch(() => undefined);
    };
    window.addEventListener("focus", checkForUpdate);
    document.addEventListener("visibilitychange", checkForUpdate);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.removeEventListener("focus", checkForUpdate);
      document.removeEventListener("visibilitychange", checkForUpdate);
    };
  }, []);

  const loadUserData = useCallback(async () => {
    setLoadingData(true);
    setDataError("");
    try {
      const [petsRes, checklistRes, favRes] = await Promise.all([
        fetch("/api/pets"),
        fetch("/api/checklist"),
        fetch("/api/favorites"),
      ]);
      if (!petsRes.ok || !checklistRes.ok || !favRes.ok) {
        throw new Error("Falha ao carregar os dados da conta");
      }

      if (petsRes.ok) {
        const petsData = await petsRes.json();
        const loadedPets: Pet[] = petsData.pets || [];
        setPets(loadedPets);
        setSelectedPetId((prev) => {
          const preferred = prev || initialPetId || initialRoute.petId || "";
          return loadedPets.some((p) => p.id === preferred) ? preferred : loadedPets[0]?.id || "";
        });
      }

      if (checklistRes.ok) {
        const checklistData = await checklistRes.json();
        setChecklistProgress(checklistData.progress || {});
      }

      if (favRes.ok) {
        const favData = await favRes.json();
        setFavorites(favData.favorites || []);
      }
    } catch {
      setDataError("Não foi possível carregar os dados do seu clube.");
    } finally {
      setLoadingData(false);
    }
  }, [initialPetId]);

  useEffect(() => {
    if (user && user.membership?.allowed !== false) {
      loadUserData();
    }
  }, [user, loadUserData]);

  const loadSummary = useCallback(async () => {
    try {
      const response = await fetch("/api/reminders/summary", { cache: "no-store" });
      if (!response.ok) return;
      setSummary(await response.json());
    } catch {
      // O resumo é complementar; a navegação continua disponível sem ele.
    }
  }, []);

  useEffect(() => {
    if (!user || user.membership?.allowed === false) return;
    void loadSummary();
    const refresh = () => void loadSummary();
    window.addEventListener("reminders:changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("reminders:changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [user, loadSummary]);

  useEffect(() => {
    if (!formDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [formDirty]);

  const confirmLeaveEditor = async () => {
    if (!formDirty) return true;
    return confirmAction({
      title: "Sair do editor?",
      description: "Você tem alterações não salvas no RG do pet. Sair mesmo assim?",
      confirmLabel: "Sair sem salvar",
      tone: "danger",
    });
  };

  const acceptTerms = async () => {
    setAcceptingTerms(true);
    try {
      const response = await fetch("/api/account/terms", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        notify.error(data.error || "Não foi possível registrar o aceite. Tente novamente.");
        return;
      }
      setUser((current) => current
        ? { ...current, termsAcceptedAt: data.termsAcceptedAt, termsVersion: data.termsVersion }
        : current);
      notify.success("Termos aceitos. Obrigado!");
    } catch {
      notify.error("Erro de conexão ao registrar o aceite.");
    } finally {
      setAcceptingTerms(false);
    }
  };

  const handleToggleChecklist = async (itemKey: string, completed: boolean) => {
    setChecklistProgress((prev) => ({ ...prev, [itemKey]: completed }));
    await fetch("/api/checklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemKey, completed }),
    });
  };

  const handleToggleFavorite = async (recipeSlug: string) => {
    const isFav = favorites.includes(recipeSlug);
    setFavorites((prev) =>
      isFav ? prev.filter((s) => s !== recipeSlug) : [...prev, recipeSlug]
    );

    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipeSlug }),
    });
    if (res.ok) {
      const data = await res.json();
      setFavorites(data.favorites || []);
    }
  };

  const clearUserState = () => {
    setUser(null);
    setActiveTab("pets");
    setPets([]);
    setSelectedPetId("");
    setReminderDraftPetId("");
    setHealthFilterPetId("");
    setChecklistProgress({});
    setFavorites([]);
    setSummary(undefined);
    setFormDirty(false);
  };

  const handleLogout = async () => {
    if (!(await confirmLeaveEditor())) return;
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  };

  const handleAccountDeleted = () => {
    clearUserState();
    window.location.href = "/";
  };

  const syncUrl = useCallback((next: Partial<AppRouteState>, mode: "push" | "replace" = "replace") => {
    if (typeof window === "undefined") return;
    const merged: AppRouteState = {
      tab: activeTab,
      petId: selectedPetId || undefined,
      petSection: petSection || undefined,
      contaSection,
      clubeSection,
      ...next,
    };
    const url = `${window.location.pathname}?${buildAppRoute(merged)}`;
    if (`${window.location.pathname}${window.location.search}` !== url) {
      window.history[mode === "push" ? "pushState" : "replaceState"]({}, "", url);
    }
  }, [activeTab, selectedPetId, petSection, contaSection, clubeSection]);

  const normalizedRef = useRef(false);
  useEffect(() => {
    if (normalizedRef.current) return;
    normalizedRef.current = true;
    syncUrl({}, "replace");
  }, [syncUrl]);

  useEffect(() => {
    const onPop = () => {
      const route = parseAppRoute(window.location.search);
      setActiveTab(user?.membership?.allowed === false ? "conta" : route.tab);
      if (route.petId) setSelectedPetId(route.petId);
      setPetSection(route.petSection ?? "");
      setContaSection(route.contaSection ?? "geral");
      if (route.clubeSection) setClubeSection(route.clubeSection);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [user?.membership?.allowed]);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    const dialog = moreDialogRef.current;
    if (!dialog) return;
    if (moreOpen && !dialog.open) dialog.showModal();
    if (!moreOpen && dialog.open) dialog.close();
  }, [moreOpen]);

  const openTab = (tab: TabId) => {
    setActiveTab(tab);
    setFormDirty(false);
    syncUrl({ tab }, "push");
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  };

  const openClube = (section: "passeio" | "petiscos") => {
    setClubeSection(section);
    setActiveTab("clube");
    setFormDirty(false);
    syncUrl({ tab: "clube", clubeSection: section }, "push");
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  };

  if (!user) {
    const next = typeof window !== "undefined" ? encodeURIComponent(`${window.location.pathname}${window.location.search}`) : "";
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <section className="rounded-3xl border border-[#533827]/10 bg-white p-6 text-center shadow-card" role="status">
          <h1 className="font-heading text-xl font-bold text-[#533827]">Sua sessão expirou</h1>
          <p className="mt-2 text-sm text-[#533827]/80">Entre novamente para continuar usando o Clube Nó Pet.</p>
          <a className="club-button club-button-primary mt-4 inline-flex" href={`/login${next ? `?next=${next}` : ""}`}>Entrar novamente</a>
        </section>
      </main>
    );
  }

  const lostPets = pets.filter((pet) => pet.lostMode);
  const overdueReminders = summary?.reminders.overdue ?? 0;
  const dueReminders = overdueReminders + (summary?.reminders.today ?? 0);

  async function goToTab(tab: TabId) {
    if (tab === activeTab) return;
    if (!(await confirmLeaveEditor())) return;
    if (tab !== "pets") setHealthFilterPetId("");
    openTab(tab);
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col">
      <a href="#app-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-[#533827] focus:shadow-card">
        Pular para o conteúdo
      </a>
      <span className="sr-only" role="status" aria-live="polite">{tabLabels[activeTab]}</span>
      {/* Fixed Top Header */}
      <header className="fixed top-0 inset-x-0 z-30 bg-[#FAF7F2]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md border-b border-[#533827]/10">
        <div className="mx-auto max-w-2xl px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icons/icon-192x192.png"
              alt="Ateliê Nó Pet"
              className="h-10 w-10 rounded-full object-cover border border-[#C86432] bg-white shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-heading text-base sm:text-lg font-bold text-[#533827] leading-tight truncate">
                Clube Nó Pet App
              </h1>
              <p className="text-[11px] font-medium text-[#C86432] leading-tight">
                por Ateliê Nó Pet
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-block text-xs font-semibold text-[#533827]/75 max-w-[140px] truncate">
              Olá, {user.nome}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white hover:bg-[#C86432]/10 border border-[#533827]/15 px-3 text-xs font-semibold text-[#533827] transition-colors"
              title="Sair da conta"
              aria-label="Sair da conta"
            >
              <LogOut className="h-3.5 w-3.5 text-[#C86432]" />
              <span className="hidden xs:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content (padding top for header, padding bottom for store banner + bottom nav) */}
      <main ref={mainRef} id="app-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-2xl px-4 pt-[calc(5rem+env(safe-area-inset-top))] pb-[calc(10rem+env(safe-area-inset-bottom))] focus:outline-none">
        {!online && (
          <p role="status" className="mb-4 rounded-2xl border border-[#533827]/15 bg-white p-3 text-sm font-semibold text-[#533827]">
            Sem conexão no momento. Suas informações podem estar desatualizadas até a conexão voltar.
          </p>
        )}
        {needsTermsAcceptance(user) && (
          <div role="region" aria-label="Aceite dos documentos legais" className="mb-4 rounded-2xl border border-[#8C9A76]/40 bg-[#F3F5EE] p-4 shadow-xs">
            <p className="font-heading text-sm font-bold text-[#3F4A32]">Revise nossos documentos</p>
            <p className="mt-0.5 text-xs text-[#533827]/85">
              Para continuar usando o Clube Nó Pet, leia e aceite os{" "}
              <a href="/legal/termos" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                Termos de Uso
              </a>{" "}
              e a{" "}
              <a href="/legal/privacidade" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#934620] underline">
                Política de Privacidade
              </a>
              .
            </p>
            <button type="button" className="club-button club-button-primary mt-3" onClick={() => void acceptTerms()} disabled={acceptingTerms}>
              {acceptingTerms ? "Registrando…" : "Li e aceito"}
            </button>
          </div>
        )}
        {lostPets.length > 0 && (
          <div role="alert" className="mb-4 flex flex-wrap items-start gap-3 rounded-2xl border border-[#C86432]/35 bg-[#F8ECE3] p-4 shadow-xs">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#934620]" />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold text-[#773719]">
                {lostPets.length === 1 ? "Modo pet perdido ativo" : `${lostPets.length} pets em modo perdido`}
              </p>
              <p className="mt-0.5 text-xs text-[#533827]/85">
                {lostPets.map((pet) => pet.name).join(", ")}{" "}
                {lostPets.length === 1 ? "está marcado" : "estão marcados"} como perdido
                {lostPets.length === 1 ? "" : "s"}. A página pública do QR Code mostra o alerta e os contatos.
              </p>
            </div>
            {activeTab !== "pets" && (
              <button
                type="button"
                className="club-button club-button-secondary"
                onClick={() => {
                  setSelectedPetId(lostPets[0].id);
                  openTab("pets");
                }}
              >
                Ver ficha
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {activeTab === "conta" || user.membership?.allowed === false ? (
          <ContaTab
            email={user.email}
            name={user.nome}
            onNameChange={(nome) => setUser((current) => (current ? { ...current, nome } : current))}
            onAccountDeleted={handleAccountDeleted}
            showPlans={showPlans}
            initialSection={contaSection}
            onSectionChange={(section) => { setContaSection(section); syncUrl({ contaSection: section }, "replace"); }}
          />
        ) : loadingData ? (
          <div className="space-y-3" role="status" aria-busy="true" aria-label="Carregando seu Clube Nó Pet">
            <div className="h-32 animate-pulse rounded-3xl border border-[#533827]/10 bg-white" />
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="h-24 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
              <div className="h-24 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
              <div className="h-24 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
            </div>
            <div className="h-40 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
            <span className="sr-only">Carregando…</span>
          </div>
        ) : dataError ? (
          <div className="rounded-2xl border border-[#533827]/10 bg-white p-6 text-center">
            <p role="alert" className="text-sm">{dataError}</p>
            <button type="button" className="club-button club-button-secondary mt-3" onClick={loadUserData}>Tentar novamente</button>
          </div>
        ) : (
          <>
            {activeTab === "inicio" && (
              <div className="space-y-4">
                <section className="rounded-3xl border border-[#533827]/10 bg-white p-5 shadow-card">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#934620]">Início</p>
                  <h2 className="mt-2 font-heading text-2xl font-bold text-[#533827]">Olá, {user.nome.split(" ")[0] || "tutor"}.</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#533827]/80">Seu espaço para proteger, cuidar e organizar a rotina do seu pet.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="club-button club-button-primary" onClick={() => openTab("pets")}>
                      <PawPrint aria-hidden="true" className="h-4 w-4" /> Ver meus pets
                    </button>
                    <button type="button" className="club-button club-button-secondary" onClick={() => openTab("saude")}>
                      <HeartPulse aria-hidden="true" className="h-4 w-4" /> Ver saúde
                    </button>
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-3">
                  <button type="button" onClick={() => openTab("pets")} className="rounded-2xl border border-[#533827]/10 bg-white p-4 text-left shadow-xs">
                    <p className="text-xs font-semibold text-[#533827]/65">Meus pets</p>
                    <p className="mt-1 font-heading text-2xl font-bold text-[#533827]">{pets.length}</p>
                    <p className="mt-1 text-xs text-[#533827]/70">{lostPets.length > 0 ? lostPets.length + " em modo perdido" : "Nenhum alerta ativo"}</p>
                  </button>
                  <button type="button" onClick={() => openTab("saude")} className="rounded-2xl border border-[#533827]/10 bg-white p-4 text-left shadow-xs">
                    <p className="text-xs font-semibold text-[#533827]/65">Saúde</p>
                    <p className="mt-1 font-heading text-2xl font-bold text-[#533827]">{dueReminders}</p>
                    <p className="mt-1 text-xs text-[#533827]/70">{overdueReminders > 0 ? overdueReminders + " atrasado(s)" : "Lembretes para atenção"}</p>
                  </button>
                  <button type="button" onClick={() => openTab("conta")} className="rounded-2xl border border-[#533827]/10 bg-white p-4 text-left shadow-xs">
                    <p className="text-xs font-semibold text-[#533827]/65">Conta</p>
                    <p className="mt-1 font-heading text-lg font-bold text-[#533827]">{user.membership?.label || "Plano"}</p>
                    <p className="mt-1 text-xs text-[#533827]/70">Plano, privacidade e acesso</p>
                  </button>
                </section>

                {lostPets.length > 0 && (
                  <section className="rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] p-4">
                    <p className="font-heading text-sm font-bold text-[#773719]">Recuperação em andamento</p>
                    <p className="mt-1 text-sm text-[#533827]/80">A página pública e os contatos de {lostPets.map((p)=>p.name).join(", ")} continuam ativos. Você pode revisar os alertas de localização na ficha do pet.</p>
                    <button type="button" className="club-button club-button-secondary mt-3" onClick={() => { setSelectedPetId(lostPets[0].id); openTab("pets"); }}>Abrir ficha do pet</button>
                  </section>
                )}

                <section className="rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-xs">
                  <p className="font-heading text-sm font-bold text-[#533827]">Acesso rápido</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <button type="button" className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3 text-left text-sm" onClick={() => openTab("pets")}><span className="font-semibold text-[#533827]">Identidade Digital Pet</span><span className="mt-1 block text-xs text-[#533827]/70">QR Code, contatos e modo perdido.</span></button>
                    <button type="button" className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3 text-left text-sm" onClick={() => openTab("saude")}><span className="font-semibold text-[#533827]">Saúde e lembretes</span><span className="mt-1 block text-xs text-[#533827]/70">Vacinas, consultas e cuidados.</span></button>
                    <button type="button" className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3 text-left text-sm" onClick={() => openClube("passeio")}><span className="font-semibold text-[#533827]">Passeio positivo</span><span className="mt-1 block text-xs text-[#533827]/70">Guia prático para o dia a dia.</span></button>
                    <button type="button" className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3 text-left text-sm" onClick={() => openClube("petiscos")}><span className="font-semibold text-[#533827]">Petiscos naturais</span><span className="mt-1 block text-xs text-[#533827]/70">Receitas simples para cães e gatos.</span></button>
                  </div>
                </section>

                {showPlans && (
                  <section className="rounded-2xl border border-[#C86432]/20 bg-[#FFF9F5] p-4">
                    <p className="font-heading text-sm font-bold text-[#533827]">Conhecer planos</p>
                    <p className="mt-1 text-sm text-[#533827]/80">Se quiser ampliar recursos, você pode conhecer os planos sem perder o acesso ao que já está usando.</p>
                    <button type="button" className="club-button club-button-secondary mt-3" onClick={() => openTab("conta")}>Ver planos</button>
                  </section>
                )}
              </div>
            )}

            {activeTab === "pets" && (
              <RgPetTab
                tutorName={user.nome}
                tutorEmail={user.email}
                pets={pets}
                selectedPetId={selectedPetId}
                onSelectPet={(id) => { setSelectedPetId(id); syncUrl({ petId: id || undefined }, "replace"); }}
                onPetSaved={(pet) => {
                  setPets((current) => current.some(({ id }) => id === pet.id)
                    ? current.map((item) => item.id === pet.id ? { ...item, ...pet } : item)
                    : [...current, pet]);
                  setSelectedPetId(pet.id);
                }}
                onPetDeleted={(id) => setPets((current) => current.filter((pet) => pet.id !== id))}
                onCreateReminder={(id) => {
                  setReminderDraftPetId(id);
                  setHealthFilterPetId(id);
                  openTab("saude");
                }}
                onViewHealth={(id) => {
                  setSelectedPetId(id);
                  setHealthFilterPetId(id);
                  openTab("saude");
                }}
                onEditingChange={(editing, dirty) => setFormDirty(Boolean(editing && dirty))}
                initialSection={petSection || undefined}
                onSectionChange={(section) => { setPetSection(section); syncUrl({ petSection: section || undefined }, "replace"); }}
              />
            )}

            {activeTab === "saude" && (
              <SaudeTab
                pets={pets}
                initialPetId={selectedPetId}
                initialFilterPetId={healthFilterPetId}
                draftPetId={reminderDraftPetId}
                onDraftOpened={() => setReminderDraftPetId("")}
                onGoToPets={() => openTab("pets")}
                checklistProgress={checklistProgress}
                onToggleChecklist={handleToggleChecklist}
              />
            )}

            {activeTab === "clube" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#533827]/10 bg-white p-2 shadow-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" aria-pressed={clubeSection === "passeio"} onClick={() => { setClubeSection("passeio"); syncUrl({ clubeSection: "passeio" }, "replace"); }} className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${clubeSection === "passeio" ? "bg-[#F8ECE3] text-[#934620]" : "text-[#533827]/75 hover:bg-[#FAF7F2]"}`}>Passeio positivo</button>
                    <button type="button" aria-pressed={clubeSection === "petiscos"} onClick={() => { setClubeSection("petiscos"); syncUrl({ clubeSection: "petiscos" }, "replace"); }} className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${clubeSection === "petiscos" ? "bg-[#F8ECE3] text-[#934620]" : "text-[#533827]/75 hover:bg-[#FAF7F2]"}`}>Petiscos naturais</button>
                  </div>
                </div>
                {clubeSection === "passeio" ? (
                  <PasseioTab checklistProgress={checklistProgress} onToggleChecklist={handleToggleChecklist} />
                ) : (
                  <PetiscosTab favorites={favorites} onToggleFavorite={handleToggleFavorite} />
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Fixed Bottom Area: Discreet Store Banner + Native Bottom Navigation */}
      <div className="fixed bottom-0 inset-x-0 z-30">
        {/* Discreet Store Banner above bottom nav */}
        <div className="bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#533827]/10">
          <div className="mx-auto max-w-2xl px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-3.5 w-3.5 text-[#C86432] shrink-0" />
              <p className="text-[11px] text-[#533827]/85 leading-tight">
                Quer uma coleira artesanal feita sob medida?{" "}
                <span className="font-semibold hidden sm:inline">
                  Conheça o Ateliê Nó Pet
                </span>
              </p>
            </div>
            <a
              href={storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[#8C9A76] hover:bg-[#7b8966] text-white px-3 py-1 text-[11px] font-heading font-bold shrink-0 shadow-xs transition-colors"
            >
              Ateliê Nó Pet
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <nav
          aria-label="Navegação principal"
          className="bg-white border-t border-[#533827]/10 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(83,56,39,0.06)]"
        >
          <div className={`mx-auto max-w-2xl grid h-16 ${user.membership?.allowed === false ? "grid-cols-1" : "grid-cols-5"}`}>
            {(
              [
                { id: "inicio", label: "Início", icon: Home },
                { id: "pets", label: "Pets", icon: PawPrint },
                { id: "saude", label: "Saúde", icon: HeartPulse },
                { id: "clube", label: "Clube", icon: BookOpen },
                ...(user.membership?.allowed === false ? [{ id: "conta", label: "Conta", icon: UserRound }] as const : []),
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const badge = tab.id === "pets" ? lostPets.length : tab.id === "saude" ? dueReminders : 0;
              const alert = tab.id === "pets" ? lostPets.length > 0 : overdueReminders > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => void goToTab(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative flex min-h-11 flex-col items-center justify-center gap-1 transition-colors ${
                    isActive
                      ? "bg-[#F8ECE3] text-[#934620]"
                      : "text-[#533827]/75 hover:text-[#533827]"
                  }`}
                >
                  {isActive && (
                    <span className="absolute top-0 h-1 w-10 rounded-b-full bg-[#C86432]" />
                  )}
                  <span className="relative">
                    <Icon
                      className={`h-5 w-5 ${isActive ? "stroke-[2.4]" : "stroke-[1.8]"}`}
                    />
                    {badge > 0 && (
                      <span
                        aria-label={`${badge} ${badge === 1 ? "item" : "itens"} para atenção`}
                        className={`absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                          alert ? "bg-[#C86432] text-white" : "bg-[#8C9A76] text-white"
                        }`}
                      >
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[11px] font-heading ${
                      isActive ? "font-bold" : "font-semibold"
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
            {user.membership?.allowed !== false && (
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                onClick={async () => {
                  if (activeTab === "beneficios" || activeTab === "conta") return;
                  setMoreOpen(true);
                }}
                className={`relative flex min-h-11 flex-col items-center justify-center gap-1 transition-colors ${
                  activeTab === "beneficios" || activeTab === "conta"
                    ? "bg-[#F8ECE3] text-[#934620]"
                    : "text-[#533827]/75 hover:text-[#533827]"
                }`}
              >
                {(activeTab === "beneficios" || activeTab === "conta") && (
                  <span className="absolute top-0 h-1 w-10 rounded-b-full bg-[#C86432]" />
                )}
                <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
                <span className="text-[11px] font-semibold font-heading">Mais</span>
              </button>
            )}
          </div>
        </nav>
        <dialog
          ref={moreDialogRef}
          aria-label="Mais opções"
          onCancel={() => setMoreOpen(false)}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-xl backdrop:bg-black/45"
        >
          <div className="grid gap-2">
            <button type="button" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left font-semibold text-[#533827] hover:bg-[#FAF7F2]" autoFocus onClick={() => { setMoreOpen(false); void goToTab("beneficios"); }}>
              <Gift aria-hidden="true" className="h-5 w-5 text-[#934620]" /> Benefícios
            </button>
            <button type="button" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left font-semibold text-[#533827] hover:bg-[#FAF7F2]" onClick={() => { setMoreOpen(false); void goToTab("conta"); }}>
              <UserRound aria-hidden="true" className="h-5 w-5 text-[#934620]" /> Conta
            </button>
            {canInstall && (
              <button
                type="button"
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left font-semibold text-[#533827] hover:bg-[#FAF7F2]"
                onClick={() => {
                  setMoreOpen(false);
                  void install().then((accepted) => { if (accepted) notify.success("Aplicativo instalado. Abra pelo ícone do Clube Nó Pet."); }).catch(() => notify.error("Não foi possível abrir a instalação do aplicativo."));
                }}
              >
                <Download aria-hidden="true" className="h-5 w-5 text-[#934620]" /> Instalar aplicativo
              </button>
            )}
            <button type="button" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left font-semibold text-[#934620] hover:bg-[#F8ECE3]" onClick={() => { setMoreOpen(false); void handleLogout(); }}>
              <LogOut aria-hidden="true" className="h-5 w-5" /> Sair da conta
            </button>
          </div>
        </dialog>
      </div>
    </div>
  );
}
