"use client";

import type { ReactNode } from "react";

export interface AdminColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  /** Aparece no cartão mobile (primeiras 4 colunas marcadas). */
  mobile?: boolean;
}

/**
 * Tabela administrativa responsiva: tabela semântica em telas médias/grandes
 * e cartões com os dados prioritários + ações em telas pequenas.
 */
export default function AdminDataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  actions,
  loading = false,
  error = "",
  onRetry,
  emptyMessage = "Nenhum registro encontrado.",
  emptyAction,
}: {
  caption: string;
  columns: AdminColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  actions?: (row: T) => ReactNode;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyMessage?: string;
  emptyAction?: ReactNode;
}) {
  const mobileColumns = columns.filter((column) => column.mobile !== false).slice(0, 4);

  if (error && rows.length === 0) {
    return (
      <div className="rounded-2xl border border-[#533827]/10 bg-white p-5" role="alert">
        <p className="text-sm text-[#934620]">{error}</p>
        {onRetry && (
          <button type="button" className="club-button club-button-secondary mt-3" onClick={onRetry}>
            Tentar novamente
          </button>
        )}
      </div>
    );
  }

  if (loading && rows.length === 0) {
    return (
      <div className="space-y-2" role="status" aria-busy="true" aria-label="Carregando">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-16 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#533827]/25 bg-white p-6 text-center">
        <p className="text-sm text-[#533827]/70">{emptyMessage}</p>
        {emptyAction}
      </div>
    );
  }

  return (
    <div aria-busy={loading}>
      {error && rows.length > 0 && (
        <p role="alert" className="mb-3 text-sm text-[#934620]">
          {error}{" "}
          {onRetry && (
            <button type="button" className="underline" onClick={onRetry}>
              Tentar novamente
            </button>
          )}
        </p>
      )}

      {/* Cartões no mobile */}
      <ul className="space-y-3 sm:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card">
            <div className="font-semibold">{columns[0]?.render(row)}</div>
            <dl className="mt-2 space-y-1 text-sm">
              {mobileColumns.slice(1).map((column) => (
                <div key={column.key} className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-[#533827]/65">{column.label}</dt>
                  <dd className="text-right">{column.render(row)}</dd>
                </div>
              ))}
            </dl>
            {actions && <div className="mt-3 flex flex-wrap gap-2 border-t border-[#533827]/10 pt-3">{actions(row)}</div>}
          </li>
        ))}
      </ul>

      {/* Tabela em telas maiores */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm">
          <caption className="mb-2 text-left font-semibold">{caption}</caption>
          <thead>
            <tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65">
              {columns.map((column) => (
                <th key={column.key} scope="col" className="py-2 pr-3">{column.label}</th>
              ))}
              {actions && <th scope="col" className="py-2">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className="border-b border-[#533827]/8 align-top">
                {columns.map((column) => (
                  <td key={column.key} className="py-2 pr-3">{column.render(row)}</td>
                ))}
                {actions && <td className="py-2"><div className="flex flex-wrap gap-2">{actions(row)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
