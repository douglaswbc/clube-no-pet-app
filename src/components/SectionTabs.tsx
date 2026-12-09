"use client";

import { useRef } from "react";
import type { LucideIcon } from "lucide-react";

export interface SectionTab {
  id: string;
  label: string;
  icon?: LucideIcon;
  badge?: number;
  alert?: boolean;
}

interface SectionTabsProps {
  idPrefix: string;
  ariaLabel: string;
  tabs: SectionTab[];
  activeId: string;
  onChange: (id: string) => void;
}

/**
 * Abas horizontais acessíveis: teclado com setas/Home/End, roving tabindex
 * e rolagem horizontal no mobile quando não couberem todas.
 */
export default function SectionTabs({
  idPrefix,
  ariaLabel,
  tabs,
  activeId,
  onChange,
}: SectionTabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const focusTab = (index: number) => {
    const next = (index + tabs.length) % tabs.length;
    refs.current[next]?.focus();
    onChange(tabs[next].id);
  };

  return (
    <div className="rounded-2xl border border-[#533827]/10 bg-white p-1.5 shadow-xs">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="no-scrollbar flex gap-1 overflow-x-auto overscroll-x-contain"
        onKeyDown={(event) => {
          const current = tabs.findIndex((tab) => tab.id === activeId);
          if (event.key === "ArrowRight") {
            event.preventDefault();
            focusTab(current + 1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            focusTab(current - 1);
          } else if (event.key === "Home") {
            event.preventDefault();
            focusTab(0);
          } else if (event.key === "End") {
            event.preventDefault();
            focusTab(tabs.length - 1);
          }
        }}
      >
        {tabs.map((tab, index) => {
          const Icon = tab.icon;
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={`flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 font-heading text-xs font-bold transition-colors ${
                selected
                  ? "bg-[#9D4825] text-white shadow-xs"
                  : "text-[#533827]/75 hover:bg-[#FAF7F2] hover:text-[#533827]"
              }`}
            >
              {Icon && <Icon aria-hidden="true" className="h-4 w-4" />}
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    selected
                      ? "bg-white/25 text-white"
                      : "bg-[#F8ECE3] text-[#934620]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
              {tab.alert && (
                <span
                  aria-label="Atenção necessária"
                  className={`ml-0.5 h-1.5 w-1.5 rounded-full ${
                    selected ? "bg-white" : "bg-[#C86432]"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
