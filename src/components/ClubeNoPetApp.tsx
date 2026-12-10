"use client";

import { useState, useEffect, useCallback } from "react";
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
} from "lucide-react";
import RgPetTab, { type Pet } from "@/components/tabs/RgPetTab";
import SaudeTab from "@/components/tabs/SaudeTab";
import PasseioTab from "@/components/tabs/PasseioTab";
import PetiscosTab from "@/components/tabs/PetiscosTab";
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

type TabId = "rg" | "saude" | "passeio" | "petiscos" | "conta";

interface ClubeNoPetAppProps {
  initialUser: SessionUser | null;
  initialTab?: string;
  initialPetId?: string;
  initialRgSection?: string;
  storeUrl: string;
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
  storeUrl,
}: ClubeNoPetAppProps) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (initialUser?.membership?.allowed === false) return "conta";
    if (
      initialTab === "saude" ||
      initialTab === "passeio" ||
      initialTab === "petiscos" ||
      initialTab === "conta" ||
      initialTab === "rg"
    ) {
      return initialTab;
    }
    return "rg";
  });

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

  // Register Service Worker proactively for PWA installability
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore SW registration failure in unsupported contexts
      });
    }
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
          const preferred = prev || initialPetId || "";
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
    setActiveTab("rg");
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

  const openTab = (tab: TabId) => {
    setActiveTab(tab);
    setFormDirty(false);
    window.scrollTo({ top: 0 });
  };

  if (!user) return null;

  const lostPets = pets.filter((pet) => pet.lostMode);
  const overdueReminders = summary?.reminders.overdue ?? 0;
  const dueReminders = overdueReminders + (summary?.reminders.today ?? 0);

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col">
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
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 pt-[calc(5rem+env(safe-area-inset-top))] pb-[calc(10rem+env(safe-area-inset-bottom))]">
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
            {activeTab !== "rg" && (
              <button
                type="button"
                className="club-button club-button-secondary"
                onClick={() => {
                  setSelectedPetId(lostPets[0].id);
                  openTab("rg");
                }}
              >
                Ver ficha
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {activeTab === "conta" || user.membership?.allowed === false ? (
          <ContaTab email={user.email} onAccountDeleted={handleAccountDeleted} />
        ) : loadingData ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-xs border border-[#533827]/10">
            <div className="mx-auto h-10 w-10 rounded-full border-2 border-[#C86432] border-t-transparent animate-spin mb-3" />
            <p className="font-heading text-sm font-bold text-[#533827]">
              Preparando seu Clube Nó Pet...
            </p>
          </div>
        ) : dataError ? (
          <div className="rounded-2xl border border-[#533827]/10 bg-white p-6 text-center">
            <p role="alert" className="text-sm">{dataError}</p>
            <button type="button" className="club-button club-button-secondary mt-3" onClick={loadUserData}>
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            {activeTab === "rg" && (
              <RgPetTab
                tutorName={user.nome}
                tutorEmail={user.email}
                pets={pets}
                selectedPetId={selectedPetId}
                onSelectPet={setSelectedPetId}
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
                initialSection={initialRgSection}
              />
            )}

            {activeTab === "saude" && (
              <SaudeTab
                pets={pets}
                initialPetId={selectedPetId}
                initialFilterPetId={healthFilterPetId}
                draftPetId={reminderDraftPetId}
                onDraftOpened={() => setReminderDraftPetId("")}
                onGoToPets={() => openTab("rg")}
                checklistProgress={checklistProgress}
                onToggleChecklist={handleToggleChecklist}
              />
            )}

            {activeTab === "passeio" && (
              <PasseioTab
                checklistProgress={checklistProgress}
                onToggleChecklist={handleToggleChecklist}
              />
            )}

            {activeTab === "petiscos" && (
              <PetiscosTab
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
              />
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
                { id: "rg", label: "RG Pet", icon: IdCard },
                { id: "saude", label: "Saúde", icon: HeartPulse },
                { id: "passeio", label: "Passeio", icon: Footprints },
                { id: "petiscos", label: "Petiscos", icon: Cookie },
                { id: "conta", label: "Conta", icon: UserRound },
              ] as const
            ).filter((tab) => user.membership?.allowed !== false || tab.id === "conta").map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const badge = tab.id === "rg" ? lostPets.length : tab.id === "saude" ? dueReminders : 0;
              const alert = tab.id === "rg" ? lostPets.length > 0 : overdueReminders > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={async () => {
                    if (tab.id === activeTab) return;
                    if (!(await confirmLeaveEditor())) return;
                    if (tab.id !== "rg") setHealthFilterPetId("");
                    openTab(tab.id);
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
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
          </div>
        </nav>
      </div>
    </div>
  );
}
