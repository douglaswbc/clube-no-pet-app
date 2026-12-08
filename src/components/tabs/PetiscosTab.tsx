"use client";

import { useState, useMemo } from "react";
import {
  Search,
  Heart,
  Clock,
  ChevronRight,
  X,
  ShieldCheck,
  ChefHat,
} from "lucide-react";
import { PETISCOS_RECIPES, type PetiscoRecipe } from "@/data/petiscos-recipes";
import PaginationControls from "@/components/PaginationControls";

interface PetiscosTabProps {
  favorites: string[];
  onToggleFavorite: (slug: string) => Promise<void>;
}

type QuickFilter = "Todas" | "Cão" | "Gato" | "Favoritas";
const recipesPerPage = 8;

export default function PetiscosTab({
  favorites,
  onToggleFavorite,
}: PetiscosTabProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuickFilter>("Todas");
  const [requestedPage, setPage] = useState(1);
  const [selectedRecipe, setSelectedRecipe] = useState<PetiscoRecipe | null>(
    null
  );

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();

    return PETISCOS_RECIPES.filter((recipe) => {
      if (filter === "Favoritas" && !favorites.includes(recipe.slug)) {
        return false;
      }
      if (
        filter === "Cão" &&
        recipe.species !== "Cão" &&
        recipe.species !== "Ambos"
      ) {
        return false;
      }
      if (
        filter === "Gato" &&
        recipe.species !== "Gato" &&
        recipe.species !== "Ambos"
      ) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        recipe.title,
        recipe.category,
        recipe.summary,
        ...recipe.ingredients,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [search, filter, favorites]);
  const totalPages = Math.ceil(filteredRecipes.length / recipesPerPage);
  const page = Math.min(requestedPage, Math.max(1, totalPages));
  const pageRecipes = filteredRecipes.slice((page - 1) * recipesPerPage, page * recipesPerPage);

  function updateSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="rounded-2xl bg-white p-5 shadow-card border border-[#533827]/10 space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-2xl bg-[#DF8A58]/15 flex items-center justify-center shrink-0">
            <ChefHat className="h-6 w-6 text-[#C86432]" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold text-[#533827]">
              Petiscos Naturais Seguros
            </h2>
            <p className="text-xs text-[#533827]/75 mt-0.5">
              8 receitas caseiras livres de conservantes para recompensar seu cão ou gato.
            </p>
          </div>
        </div>

        {/* Search Input by Ingredient */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#533827]/45" />
          <input
            type="text"
            value={search}
            onChange={(e) => updateSearch(e.target.value)}
            placeholder="Buscar por ingrediente (ex.: frango, atum, aveia, banana...)"
            className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/70 pl-10 pr-9 py-2.5 text-sm text-[#533827] placeholder:text-[#533827]/45 focus:border-[#C86432] focus:bg-white focus:outline-hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => updateSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#533827]/45 hover:text-[#C86432]"
              aria-label="Limpar busca"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Quick Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {(
            [
              { key: "Todas", label: `Todas (${PETISCOS_RECIPES.length})` },
              { key: "Cão", label: "🐶 Cães" },
              { key: "Gato", label: "🐱 Gatos" },
              { key: "Favoritas", label: `❤️ Favoritas (${favorites.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => { setFilter(item.key); setPage(1); }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold shrink-0 transition-all border ${
                filter === item.key
                  ? "bg-[#C86432] text-white border-[#C86432]"
                  : "bg-[#FAF7F2] text-[#533827] border-[#533827]/15 hover:border-[#DF8A58]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recipes Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center border border-[#533827]/10">
          <p className="font-heading text-sm font-bold text-[#533827]">
            Nenhuma receita encontrada
          </p>
          <p className="text-xs text-[#533827]/65 mt-1">
            Tente outro ingrediente ou limpe os filtros acima.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pageRecipes.map((recipe) => {
            const isFav = favorites.includes(recipe.slug);

            return (
              <div
                key={recipe.slug}
                className="rounded-2xl bg-white p-4 shadow-xs border border-[#533827]/10 flex flex-col justify-between hover:border-[#DF8A58] transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-10 w-10 rounded-xl bg-[#FAF7F2] border border-[#533827]/10 flex items-center justify-center text-xl">
                        {recipe.emoji}
                      </span>
                      <div>
                        <span className="inline-block rounded-full bg-[#8C9A76]/15 px-2 py-0.5 text-[10px] font-bold text-[#533827]">
                          {recipe.species === "Ambos"
                            ? "🐶 Cão & 🐱 Gato"
                            : recipe.species === "Gato"
                              ? "🐱 Gato"
                              : "🐶 Cão"}
                        </span>
                        <div className="flex items-center gap-1 text-[10px] text-[#533827]/60 mt-0.5">
                          <Clock className="h-3 w-3" />
                          <span>{recipe.prepTime}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(recipe.slug)}
                      className={`p-2 rounded-full transition-colors ${
                        isFav
                          ? "bg-[#C86432]/10 text-[#C86432]"
                          : "text-[#533827]/35 hover:text-[#C86432]"
                      }`}
                      aria-label={
                        isFav ? "Remover dos favoritos" : "Favoritar receita"
                      }
                    >
                      <Heart
                        className={`h-5 w-5 ${isFav ? "fill-[#C86432]" : ""}`}
                      />
                    </button>
                  </div>

                  <h3 className="font-heading text-sm font-bold text-[#533827] mt-3">
                    {recipe.title}
                  </h3>
                  <p className="text-xs text-[#533827]/75 mt-1 leading-relaxed">
                    {recipe.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRecipe(recipe)}
                  className="mt-4 w-full rounded-xl bg-[#FAF7F2] hover:bg-[#C86432] text-[#C86432] hover:text-white border border-[#C86432]/25 py-2 px-3 text-xs font-heading font-bold flex items-center justify-center gap-1 transition-all"
                >
                  Ver ingredientes e preparo
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <PaginationControls page={page} totalPages={totalPages} label="Paginação de receitas" onPageChange={setPage} />

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div
          className="fixed inset-0 z-50 bg-[#533827]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedRecipe(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#FAF7F2] p-5 shadow-2xl border border-[#533827]/15 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-12 w-12 rounded-2xl bg-white border border-[#533827]/10 flex items-center justify-center text-2xl shadow-xs">
                  {selectedRecipe.emoji}
                </span>
                <div>
                  <span className="inline-block rounded-full bg-[#8C9A76] text-white px-2.5 py-0.5 text-[10px] font-bold">
                    {selectedRecipe.category} • {selectedRecipe.prepTime}
                  </span>
                  <h3 className="font-heading text-lg font-bold text-[#533827] mt-1">
                    {selectedRecipe.title}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                className="rounded-full bg-white p-2 text-[#533827]/70 hover:text-[#C86432] border border-[#533827]/10"
                aria-label="Fechar receita"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-white p-4 border border-[#533827]/10 space-y-2">
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#C86432]">
                Ingredientes
              </h4>
              <ul className="space-y-1.5">
                {selectedRecipe.ingredients.map((ing, i) => (
                  <li
                    key={i}
                    className="text-xs text-[#533827] flex items-start gap-2"
                  >
                    <span className="text-[#C86432] font-bold">•</span>
                    <span>{ing}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white p-4 border border-[#533827]/10 space-y-2.5">
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#C86432]">
                Modo de Preparo
              </h4>
              <ol className="space-y-2">
                {selectedRecipe.steps.map((st, i) => (
                  <li
                    key={i}
                    className="text-xs text-[#533827] flex items-start gap-2.5 leading-relaxed"
                  >
                    <span className="h-5 w-5 rounded-full bg-[#DF8A58]/20 text-[#C86432] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{st}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl bg-[#8C9A76]/15 border border-[#8C9A76]/35 p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#8C9A76] shrink-0 mt-0.5" />
              <div className="text-xs text-[#533827] leading-relaxed">
                <strong>Dica de Segurança &amp; Nutrição:</strong>{" "}
                {selectedRecipe.nutritionTip}
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => onToggleFavorite(selectedRecipe.slug)}
                className={`flex-1 rounded-xl py-3 px-4 text-xs font-heading font-bold flex items-center justify-center gap-2 border transition-all ${
                  favorites.includes(selectedRecipe.slug)
                    ? "bg-[#C86432] text-white border-[#C86432]"
                    : "bg-white text-[#C86432] border-[#C86432]/30"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    favorites.includes(selectedRecipe.slug) ? "fill-white" : ""
                  }`}
                />
                {favorites.includes(selectedRecipe.slug)
                  ? "Salva nos Favoritos"
                  : "Favoritar Receita"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                className="rounded-xl bg-[#533827] text-white px-5 py-3 text-xs font-heading font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
