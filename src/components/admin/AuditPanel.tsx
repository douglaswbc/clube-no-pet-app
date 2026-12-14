"use client";

import { useState } from "react";

import { input, panel, auditLabels, formatTime, AuditData, Pagination } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
export default function AuditPanel() {
  const [auditPage, setAuditPage] = useState(1);
  const [filters, setFilters] = useState({ admin: "", action: "", target: "", from: "", to: "" });
  function change(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setAuditPage(1);
  }
  const query = useAdminQuery<AuditData>(
    "/api/admin/audit?" + new URLSearchParams({ ...filters, page: String(auditPage) }),
  );
  const { data: audit, loading } = query;
  return (
    <>
      <form
        className={panel + " mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"}
        onSubmit={(event) => {
          event.preventDefault();
          void query.refresh();
        }}
      >
        <label className="grid gap-1 text-sm">
          Administrador
          <input
            className={input}
            value={filters.admin}
            maxLength={120}
            onChange={(e) => change("admin", e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Ação
          <select className={input} value={filters.action} onChange={(e) => change("action", e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(auditLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Identificador do registro
          <input
            className={input}
            value={filters.target}
            maxLength={191}
            onChange={(e) => change("target", e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Desde
          <input className={input} type="date" value={filters.from} onChange={(e) => change("from", e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          Até
          <input className={input} type="date" value={filters.to} onChange={(e) => change("to", e.target.value)} />
        </label>
        <button type="submit" className="club-button club-button-secondary self-end">
          Filtrar
        </button>
      </form>
      <QueryStatus {...query} />{" "}
      <section className={panel} aria-labelledby="admin-audit-heading">
        <h2 id="admin-audit-heading" className="font-heading text-xl font-bold">
          Auditoria
        </h2>
        <p className="mt-1 text-sm text-[#533827]/75">Ações sensíveis registradas pelas contas administrativas.</p>
        {audit && (
          <>
            {audit.logs.length === 0 && <p className="mt-2 text-sm">Nenhuma ação registrada.</p>}
            <ul className="mt-2 divide-y divide-[#533827]/10">
              {audit.logs.map((entry) => (
                <li key={entry.id} className="py-3 text-sm">
                  <p className="font-semibold">{auditLabels[entry.action] ?? entry.action}</p>
                  <p className="break-words text-[#533827]/85">{entry.summary}</p>
                  <p className="mt-0.5 text-xs text-[#533827]/65">
                    {entry.adminEmail} · {formatTime.format(new Date(entry.createdAt))}
                  </p>
                </li>
              ))}
            </ul>
            <Pagination
              pagination={audit}
              label="Paginação da auditoria"
              disabled={loading}
              itemCountLabel={`${audit.total} ${audit.total === 1 ? "registro" : "registros"}`}
              onPageChange={setAuditPage}
            />
          </>
        )}
      </section>
    </>
  );
}
