"use client";
import Link from "next/link";
import { useState } from "react";
import type { AdminPagination } from "@/lib/admin-pagination";
import { formatDate, input, panel, Pagination } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";

interface PetPage extends AdminPagination {
  pets: {
    id: string;
    name: string;
    species: string;
    breed: string;
    createdAt: string;
    lostMode: boolean;
    identified: boolean;
    ownerName: string;
    sightingsCount: number;
    issues: string[];
  }[];
}
export default function PetsPanel() {
  const [filters, setFilters] = useState({ q: "", species: "", breed: "", lost: "", identity: "", inconsistent: "" });
  const [page, setPage] = useState(1);
  function change(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }
  const query = useAdminQuery<PetPage>("/api/admin/pets?" + new URLSearchParams({ ...filters, page: String(page) }));
  return (
    <div className="space-y-4">
      <form
        className={`${panel} grid gap-3 sm:grid-cols-2 xl:grid-cols-3`}
        onSubmit={(event) => {
          event.preventDefault();
          void query.refresh();
        }}
      >
        <label className="grid gap-1 text-sm font-semibold">
          Nome do pet
          <input className={input} value={filters.q} maxLength={120} onChange={(e) => change("q", e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Espécie
          <select className={input} value={filters.species} onChange={(e) => change("species", e.target.value)}>
            <option value="">Todas</option>
            <option>Cão</option>
            <option>Gato</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Raça
          <input
            className={input}
            value={filters.breed}
            maxLength={120}
            onChange={(e) => change("breed", e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Modo perdido
          <select className={input} value={filters.lost} onChange={(e) => change("lost", e.target.value)}>
            <option value="">Todos</option>
            <option value="1">Ativo</option>
            <option value="0">Desativado</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Identificação
          <select className={input} value={filters.identity} onChange={(e) => change("identity", e.target.value)}>
            <option value="">Todas</option>
            <option value="enabled">Ativa</option>
            <option value="missing">Não ativada</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={filters.inconsistent === "1"}
            onChange={(e) => change("inconsistent", e.target.checked ? "1" : "")}
          />
          Somente inconsistências
        </label>
        <button type="submit" className="club-button club-button-secondary justify-self-start">
          Buscar
        </button>
      </form>
      <QueryStatus {...query} />
      <section className={panel} aria-label="Pets cadastrados">
        {query.data?.pets.length === 0 && <p>Nenhum pet encontrado com esses filtros.</p>}
        <ul className="divide-y divide-[#533827]/10">
          {query.data?.pets.map((pet) => (
            <li key={pet.id} className="grid gap-2 py-4 sm:grid-cols-2">
              <div className="min-w-0 break-words">
                <h2 className="font-heading text-lg font-bold">{pet.name}</h2>
                <p className="text-sm">
                  {pet.species} · {pet.breed || "Raça não informada"}
                </p>
                <p className="mt-1 text-sm">Responsável: {pet.ownerName}</p>
                <Link
                  className="text-sm font-semibold text-[#934620] underline"
                  href={"/admin/usuarios?q=" + encodeURIComponent(pet.ownerName)}
                >
                  Consultar conta do responsável
                </Link>
              </div>
              <div className="min-w-0 space-y-1 text-sm">
                <p>
                  {pet.identified ? "Identificação ativa" : "Identificação não ativada"} ·{" "}
                  <strong className={pet.lostMode ? "text-red-800" : ""}>
                    {pet.lostMode ? "Em modo perdido" : "Modo perdido desativado"}
                  </strong>
                </p>
                <p>{pet.sightingsCount} acessos e avistamentos registrados</p>
                <p>Cadastro em {formatDate.format(new Date(pet.createdAt))}</p>
                {pet.issues.map((issue) => (
                  <p key={issue} className="font-semibold text-[#934620]">
                    {issue}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
        {query.data && (
          <Pagination
            pagination={query.data}
            label="Paginação de pets"
            itemCountLabel={`${query.data.total} pets`}
            disabled={query.loading}
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}
