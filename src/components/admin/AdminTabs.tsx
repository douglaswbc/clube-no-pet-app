"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { nextTabIndex } from "@/lib/admin-tabs";

export interface AdminTabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

/**
 * Abas acessíveis do painel administrativo (padrão WAI-ARIA Tabs).
 *
 * - Seta esquerda/direita, Home e End movem o foco entre as abas.
 * - Apenas a aba ativa entra na ordem de tabulação.
 * - Todos os painéis permanecem montados (formulários não perdem o que foi
 *   digitado ao trocar de aba), mas somente o ativo é exibido.
 */
export default function AdminTabs({
  items,
  label,
  initialId,
}: {
  items: AdminTabItem[];
  label: string;
  initialId?: string;
}) {
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const initial = initialId && items.some((item) => item.id === initialId) ? initialId : items[0]?.id;
  const [activeId, setActiveId] = useState(initial);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  if (!items.length) return null;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const nextIndex = nextTabIndex(event.key, index, items.length);
    if (nextIndex === null) return;
    event.preventDefault();

    const nextId = items[nextIndex].id;
    setActiveId(nextId);
    tabRefs.current[nextId]?.focus();
  }

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label={label}
        className="flex gap-1 overflow-x-auto rounded-2xl border border-[#533827]/10 bg-white p-1.5 shadow-card"
      >
        {items.map((item, index) => {
          const selected = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(element) => {
                tabRefs.current[item.id] = element;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${index}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveId(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`min-h-11 shrink-0 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#934620] ${
                selected
                  ? "bg-[#934620] text-white"
                  : "text-[#533827]/80 hover:bg-[#F8ECE3]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {items.map((item, index) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${baseId}-panel-${index}`}
          aria-labelledby={`${baseId}-tab-${index}`}
          hidden={item.id !== activeId}
          tabIndex={0}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#934620]"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
