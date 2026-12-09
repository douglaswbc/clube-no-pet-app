"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { HealthReminderData } from "@/types/app";

const weekdays = ["D", "S", "T", "Q", "Q", "S", "S"];
const monthNames = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function todayString() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export default function ReminderCalendar({ reminders }: { reminders: HealthReminderData[] }) {
  const today = todayString();
  const [year, month] = today.split("-").map(Number);
  const [cursor, setCursor] = useState({ year, month: month - 1 });
  const [selected, setSelected] = useState(today);

  const byDate = useMemo(() => {
    const map = new Map<string, HealthReminderData[]>();
    for (const reminder of reminders) {
      if (!reminder.nextDueDate) continue;
      const list = map.get(reminder.nextDueDate) ?? [];
      list.push(reminder);
      map.set(reminder.nextDueDate, list);
    }
    return map;
  }, [reminders]);

  const firstWeekday = new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const dateKey = (day: number) => `${cursor.year}-${pad(cursor.month + 1)}-${pad(day)}`;
  const selectedReminders = byDate.get(selected) ?? [];
  const monthKey = `${cursor.year}-${pad(cursor.month + 1)}`;
  const monthReminderCount = [...byDate.entries()]
    .filter(([key]) => key.startsWith(monthKey))
    .reduce((total, [, list]) => total + list.length, 0);

  function moveMonth(delta: number) {
    setCursor((current) => {
      const date = new Date(Date.UTC(current.year, current.month + delta, 1));
      return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
    });
  }

  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="reminder-calendar-heading">
      <div className="flex items-center justify-between gap-2">
        <h3 id="reminder-calendar-heading" className="flex items-center gap-2 font-heading text-sm font-bold">
          <CalendarDays aria-hidden="true" className="h-4 w-4 text-[#934620]" />
          Calendário
        </h3>
        <div className="flex items-center gap-1">
          <button type="button" className="club-icon-button h-9 w-9" onClick={() => moveMonth(-1)} aria-label="Mês anterior">
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <span className="min-w-32 text-center text-xs font-semibold capitalize">
            {monthNames[cursor.month]} {cursor.year}
          </span>
          <button type="button" className="club-icon-button h-9 w-9" onClick={() => moveMonth(1)} aria-label="Próximo mês">
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-[#533827]/60">
        {weekdays.map((weekday, index) => <span key={`${weekday}-${index}`}>{weekday}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) return <span key={`empty-${index}`} />;
          const key = dateKey(day);
          const due = byDate.get(key) ?? [];
          const isToday = key === today;
          const isSelected = key === selected;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={isSelected}
              aria-label={`${day} de ${monthNames[cursor.month]}${due.length ? `, ${due.length} lembrete(s)` : ""}`}
              className={`flex min-h-10 flex-col items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                isSelected
                  ? "bg-[#9D4825] text-white"
                  : isToday
                    ? "bg-[#F8ECE3] text-[#934620]"
                    : "hover:bg-[#FAF7F2]"
              }`}
            >
              {day}
              <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
                {due.slice(0, 3).map((reminder) => (
                  <span
                    key={reminder.id}
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-white" : reminder.completed ? "bg-[#8C9A76]" : "bg-[#C86432]"
                    }`}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] font-semibold text-[#533827]/65">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C86432]" aria-hidden="true" />
          Pendente
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#8C9A76]" aria-hidden="true" />
          Concluído
        </span>
        <span className="ml-auto">
          {monthReminderCount === 1 ? "1 cuidado no mês" : `${monthReminderCount} cuidados no mês`}
        </span>
      </div>

      {selectedReminders.length > 0 ? (
        <ul className="mt-3 space-y-1.5 border-t border-[#533827]/10 pt-3">
          {selectedReminders.map((reminder) => (
            <li key={reminder.id} className="flex items-start gap-2 text-xs">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C86432]" />
              <span className="min-w-0">
                <span className={`font-semibold ${reminder.completed ? "line-through opacity-60" : ""}`}>
                  {reminder.title}
                </span>
                <span className="text-[#533827]/70"> · {reminder.category} · {reminder.pet.name}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 border-t border-[#533827]/10 pt-3 text-xs text-[#533827]/65">
          Nenhum lembrete em {selected.split("-").reverse().join("/")}.
        </p>
      )}
    </section>
  );
}
