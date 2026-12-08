"use client";

import { useState, useEffect, useCallback } from "react";
import {
  IdCard,
  HeartPulse,
  Footprints,
  Cookie,
  LogOut,
  ExternalLink,
} from "lucide-react";
import WelcomeAuth from "@/components/WelcomeAuth";
import RgPetTab from "@/components/tabs/RgPetTab";
import SaudeTab from "@/components/tabs/SaudeTab";
import PasseioTab from "@/components/tabs/PasseioTab";
import PetiscosTab from "@/components/tabs/PetiscosTab";
import type { PetData, TabKey, UserInfo } from "@/types/app";

interface ClubeAppShellProps {
  initialUser: UserInfo | null;
  initialTab?: TabKey;
}

const NAV_TABS: { key: TabKey; label: string; icon: typeof IdCard }[] = [
  { key: "rg", label: "RG Pet", icon: IdCard },
  { key: "saude", label: "Saúde", icon: HeartPulse },
  { key: "passeio", label: "Passeio", icon: Footprints },
  { key: "petiscos", label: "Petiscos", icon: Cookie },
];

export default function ClubeAppShell({
  initialUser,
  initialTab = "rg",
}: ClubeAppShellProps) {
  const [user, setUser] = useState<UserInfo | null>(initialUser);
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [pets, setPets] = useState<PetData[]>([]);
  const [selectedPetId, setSelectedPetId] = useState("");
  const [checklistProgress, setChecklistProgress] = useState<
    Record<string, boolean>
  >({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const storeUrl =
    process.env.NEXT_PUBLIC_STORE_URL || "https://atelienopet.com.br";

  const loadAppData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [petsRes, checklistRes, favRes] = await Promise.all([
        fetch("/api/pets"),
        fetch("/api/checklist"),
        fetch("/api/favorites"),
      ]);

      if (petsRes.ok) {
        const d = await petsRes.json();
        setPets(d.pets || []);
      }
      if (checklistRes.ok) {
        const d = await checklistRes.json();
        setChecklistProgress(d.progress || {});
      }
      if (favRes.ok) {
        const d = await favRes.json();
        setFavorites(d.favorites || []);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadAppData();
    }
  }, [user, loadAppData]);

  // Register Service Worker early when authenticated
  useEffect(() => {
    if (
      user &&
      typeof window !== "undefined" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore SW registration failure in unsupported contexts
      });
    }
  }, [user]);

  const handleToggleChecklist = async (itemKey: string, completed: boolean) => {
    setChecklistProgress((prev) => ({ ...prev, [itemKey]: completed }));
    await fetch("/api/checklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemKey, completed }),
    });
  };

  const handleToggleFavorite = async (recipeSlug: string) => {
    const currentlyFav = favorites.includes(recipeSlug);
    setFavorites((prev) =>
      currentlyFav
        ? prev.filter((s) => s !== recipeSlug)
        : [...prev, recipeSlug]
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

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setPets([]);
    setChecklistProgress({});
    setFavorites([]);
  };

  if (!user) {
    return <WelcomeAuth onAuthenticated={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#533827] flex flex-col">
      {/* Fixed Header */}
      <header className="fixed top-0 left-0 right-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#533827]/10">
        <div className="mx-auto max-w-2xl px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icons/icon-192x192.png"
              alt="Ateliê Nó Pet"
              className="h-10 w-10 rounded-full object-cover border border-[#C86432] bg-white shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-heading text-base sm:text-lg font-bold text-[#533827] leading-tight truncate">
                Clube Nó Pet App
              </h1>
              <p className="text-[11px] font-semibold text-[#C86432] leading-tight">
                por Ateliê Nó Pet
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-block text-xs font-medium text-[#533827]/75 max-w-[140px] truncate">
              Olá, {user.nome.split(" ")[0]}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-[#533827]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#533827]/80 hover:text-[#C86432] hover:border-[#C86432]/40 transition-colors"
              title="Sair da conta"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area (padded for fixed header + fixed store banner + fixed bottom nav) */}
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 pt-20 pb-36">
        {loadingData && pets.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-xs border border-[#533827]/10 text-sm text-[#533827]/70">
            Carregando seu Clube Nó Pet...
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
                    ? current.map((item) => item.id === pet.id ? pet : item)
                    : [...current, pet]);
                  setSelectedPetId(pet.id);
                }}
                onPetDeleted={(id) => setPets((current) => current.filter((pet) => pet.id !== id))}
              />
            )}
            {activeTab === "saude" && (
              <SaudeTab
                pets={pets}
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

      {/* Discreet Store Banner above Bottom Nav on all screens */}
      <div className="fixed bottom-[64px] left-0 right-0 z-20 px-3 pb-1.5 pointer-events-none">
        <div className="mx-auto max-w-2xl pointer-events-auto rounded-2xl bg-white/95 backdrop-blur-md border border-[#8C9A76]/35 shadow-artesanal px-3.5 py-2 flex items-center justify-between gap-2.5">
          <p className="text-[11px] sm:text-xs font-medium text-[#533827] leading-snug">
            Quer uma coleira artesanal feita sob medida?{" "}
            <span className="font-bold text-[#C86432]">
              Conheça o Ateliê Nó Pet
            </span>
          </p>
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-xl bg-[#8C9A76] hover:bg-[#7b8966] text-white px-3 py-1.5 text-[11px] font-heading font-bold shrink-0 shadow-xs transition-colors"
          >
            <span>Visitar</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Fixed Bottom Navigation (Native App Style) */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-white border-t border-[#533827]/10 shadow-[0_-4px_20px_rgba(83,56,39,0.06)]"
      >
        <div className="mx-auto max-w-2xl h-full grid grid-cols-4">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? "text-[#C86432]"
                    : "text-[#533827]/55 hover:text-[#533827]"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 h-1 w-10 rounded-b-full bg-[#C86432]" />
                )}
                <Icon
                  className={`h-5 w-5 transition-transform ${
                    isActive ? "scale-110" : ""
                  }`}
                />
                <span className="font-heading text-[11px] font-bold">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
