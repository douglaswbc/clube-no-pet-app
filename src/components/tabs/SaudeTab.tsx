"use client";

import { toast } from "react-toastify";
import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  Circle,
  Plus,
  Syringe,
  Trash2,
  CalendarClock,
  Sparkles,
  Info,
  Repeat,
  CalendarPlus,
  BellRing,
  ArrowRight,
} from "lucide-react";
import PushSettings from "@/components/tabs/PushSettings";
import PaginationControls from "@/components/PaginationControls";
import ReminderCalendar from "@/components/tabs/ReminderCalendar";
import { MONTHLY_HEALTH_CHECKLIST } from "@/data/saude-checklist";
import { RECURRENCE_LABELS, googleCalendarUrl, recurrenceLabel, type RecurrenceUnit } from "@/lib/reminders";
import { usePushStatus } from "@/lib/use-push-status";
import type { PetData, HealthReminderData } from "@/types/app";

interface SaudeTabProps {
  pets: PetData[];
  initialPetId?: string;
  initialFilterPetId?: string;
  draftPetId?: string;
  onDraftOpened?: () => void;
  onGoToPets?: () => void;
  checklistProgress: Record<string, boolean>;
  onToggleChecklist: (itemKey: string, completed: boolean) => Promise<void>;
}

const remindersPerPage = 10;

const CATEGORIES = [
  "Vacinas",
  "Vermífugo",
  "Antipulgas",
  "Banho & Tosa",
] as const;

const CATEGORY_SUGGESTIONS: Record<string, string[]> = {
  Vacinas: ["Vacina V10 / V8", "Antirrábica", "V4 / V5 Felina", "Gripe Canina"],
  Vermífugo: ["Vermífugo Trimestral", "Dose Reforço Vermífugo"],
  Antipulgas: ["Antipulgas Mensal", "Coleira Antiparasitária"],
  "Banho & Tosa": ["Banho & Tosa Higiênica", "Corte de Unhas", "Hidratação"],
};

function formatShortDate(dateStr: string): string {
  if (!dateStr) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return dateStr;
}

function getDueBadge(nextDueDate: string, completed: boolean, today: string) {
  if (completed) {
    return {
      label: "Concluído",
      bg: "bg-[#8C9A76]/15 text-[#533827] border-[#8C9A76]/30",
    };
  }
  const match = /^\d{4}-\d{2}-\d{2}$/.exec(nextDueDate);
  if (!match) {
    return {
      label: "Agendado",
      bg: "bg-[#DF8A58]/15 text-[#533827] border-[#DF8A58]/30",
    };
  }

  const diffDays = Math.round((Date.parse(nextDueDate) - Date.parse(today)) / 86_400_000);

  if (diffDays < 0) {
    return {
      label: `Atrasado (${Math.abs(diffDays)}d)`,
      bg: "bg-[#C86432]/15 text-[#C86432] border-[#C86432]/40",
    };
  }
  if (diffDays === 0) {
    return {
      label: "Hoje!",
      bg: "bg-[#C86432] text-white border-[#C86432]",
    };
  }
  if (diffDays === 1) {
    return {
      label: "Amanhã",
      bg: "bg-[#DF8A58] text-white border-[#DF8A58]",
    };
  }
  return {
    label: `Em ${diffDays} dias`,
    bg: "bg-[#8C9A76]/15 text-[#533827] border-[#8C9A76]/30",
  };
}

const dueGroups = [
  { key: "late", label: "Atrasados" },
  { key: "today", label: "Hoje" },
  { key: "next", label: "Próximos" },
  { key: "done", label: "Concluídos" },
] as const;

type DueGroup = (typeof dueGroups)[number]["key"];

function getDueGroup(reminder: HealthReminderData, today: string): DueGroup {
  if (reminder.completed) return "done";
  if (reminder.nextDueDate === today) return "today";
  if (reminder.nextDueDate && reminder.nextDueDate < today) return "late";
  return "next";
}

export default function SaudeTab({
  pets,
  initialPetId,
  initialFilterPetId,
  draftPetId,
  onDraftOpened,
  onGoToPets,
  checklistProgress,
  onToggleChecklist,
}: SaudeTabProps) {
  const [reminders, setReminders] = useState<HealthReminderData[]>([]);
  const [loadingReminders, setLoadingReminders] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>("Todos");
  const pushStatus = usePushStatus();

  const defaultPetId = pets.find((pet) => pet.id === (draftPetId || initialPetId))?.id || pets[0]?.id || "";
  const [filterPet, setFilterPet] = useState(() =>
    pets.length > 1 && initialFilterPetId && pets.some((pet) => pet.id === initialFilterPetId)
      ? initialFilterPetId
      : ""
  );
  const [filterDue, setFilterDue] = useState<DueGroup | null>(null);
  const [requestedPage, setPage] = useState(1);
  const [listError, setListError] = useState("");
  const [pendingReminderId, setPendingReminderId] = useState<string>();
  const [showForm, setShowForm] = useState(Boolean(draftPetId));
  const [petId, setPetId] = useState(defaultPetId);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("Vacinas");
  const [doneDate, setDoneDate] = useState("");
  const [nextDueDate, setNextDueDate] = useState("");
  const [notifyDaysBefore, setNotifyDaysBefore] = useState(1);
  const [recurrence, setRecurrence] = useState<RecurrenceUnit>("none");
  const [recurrenceDays, setRecurrenceDays] = useState(1);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [titleError, setTitleError] = useState("");

  useEffect(() => {
    if (draftPetId) onDraftOpened?.();
  }, [draftPetId, onDraftOpened]);

  const fetchReminders = useCallback(async () => {
    setLoadingReminders(true);
    setListError("");
    try {
      const res = await fetch("/api/reminders");
      if (!res.ok) throw new Error("Falha ao carregar a agenda");
      const data = await res.json();
      setReminders(data.reminders || []);
    } catch {
      setListError("Não foi possível carregar os lembretes.");
    } finally {
      setLoadingReminders(false);
    }
  }, []);

  const announceReminderChange = useCallback(() => {
    window.dispatchEvent(new Event("reminders:changed"));
  }, []);

  useEffect(() => {
    void fetchReminders();
  }, [fetchReminders]);

  const openReminderForm = () => {
    setPetId(filterPet || defaultPetId);
    setShowForm(true);
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!title.trim()) {
      setTitleError("Informe o nome do cuidado.");
      return;
    }
    setTitleError("");
    setSaving(true);

    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petId,
          title,
          category,
          doneDate,
          nextDueDate,
          notifyDaysBefore: Number(notifyDaysBefore),
          recurrence,
          recurrenceDays,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Erro ao salvar lembrete.");
        return;
      }

      setTitle("");
      setDoneDate("");
      setNextDueDate("");
      setNotifyDaysBefore(1);
      setRecurrence("none");
      setRecurrenceDays(1);
      setNotes("");
      setShowForm(false);
      setFilterPet(pets.length > 1 ? petId : "");
      setFilterCategory("Todos");
      setFilterDue(null);
      setPage(1);
      setReminders((current) => [...current, data.reminder]);
      announceReminderChange();
      toast.success(({ closeToast }) => (
        <div>
          <p>Lembrete salvo.</p>
          <a href="#push-heading" className="font-semibold text-[#934620] underline" onClick={() => closeToast()}>
            Configurar notificações
          </a>
        </div>
      ), { toastId: "reminder-saved", autoClose: 7000 });
    } catch {
      setFormError("Erro de conexão ao salvar lembrete.");
    } finally {
      setSaving(false);
    }
  };

  const handleReminderAction = async (reminder: HealthReminderData, method: "PATCH" | "DELETE") => {
    if (
      method === "DELETE" &&
      !(await confirmAction({
        title: "Excluir lembrete?",
        description: `O lembrete “${reminder.title}” será removido do histórico.`,
        confirmLabel: "Excluir",
        tone: "danger",
      }))
    ) return;
    setPendingReminderId(reminder.id);
    try {
      const res = await fetch(`/api/reminders/${reminder.id}`, method === "DELETE" ? { method } : {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !reminder.completed }),
      });
      if (!res.ok) throw new Error("Falha ao atualizar");
      if (method === "DELETE") {
        setReminders((current) => current.filter(({ id }) => id !== reminder.id));
        notify.success("Lembrete excluído.");
      } else {
        const data = await res.json();
        setReminders((current) => {
          const updated = current.map((item) => item.id === reminder.id ? data.reminder : item);
          return data.nextReminder ? [...updated, data.nextReminder] : updated;
        });
        notify.success(
          reminder.completed
            ? "Lembrete reaberto."
            : data.nextReminder
              ? `Concluído! Próxima ocorrência em ${formatShortDate(data.nextReminder.nextDueDate)}.`
              : "Cuidado marcado como concluído."
        );
      }
      announceReminderChange();
    } catch {
      notify.error("Não foi possível atualizar o lembrete. Tente novamente.");
    } finally {
      setPendingReminderId(undefined);
    }
  };

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const matchingReminders = reminders.filter((reminder) =>
    (!filterPet || reminder.petId === filterPet) &&
    (filterCategory === "Todos" || reminder.category === filterCategory)
  );
  const groups = matchingReminders.reduce<Record<DueGroup, HealthReminderData[]>>((result, reminder) => {
    result[getDueGroup(reminder, today)].push(reminder);
    return result;
  }, { late: [], today: [], next: [], done: [] });
  const visibleGroups = dueGroups.filter(({ key }) => !filterDue || filterDue === key);
  const orderedReminders = visibleGroups.flatMap(({ key }) =>
    groups[key].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
  );
  const totalPages = Math.ceil(orderedReminders.length / remindersPerPage);
  const page = Math.min(requestedPage, Math.max(1, totalPages));
  const pageIds = new Set(
    orderedReminders.slice((page - 1) * remindersPerPage, page * remindersPerPage).map(({ id }) => id)
  );
  const pageGroups = visibleGroups.map(({ key, label }) => ({
    key, label, reminders: groups[key].filter(({ id }) => pageIds.has(id)),
  })).filter(({ reminders }) => reminders.length > 0);

  const completedChecklistCount = MONTHLY_HEALTH_CHECKLIST.filter(
    (item) => checklistProgress[item.key]
  ).length;
  const pendingRemindersCount = reminders.filter((reminder) => !reminder.completed).length;
  const remindersWithoutPush =
    pendingRemindersCount > 0 &&
    pushStatus.status !== "active" &&
    pushStatus.status !== "checking";

  const scrollToPushSettings = () => {
    const heading = document.getElementById("push-heading");
    heading?.scrollIntoView({ behavior: "smooth", block: "center" });
    heading?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-5">
      {/* Reminders Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-lg font-bold text-[#533827] flex items-center gap-2">
            <Syringe className="h-5 w-5 text-[#C86432]" />
            Agenda de Saúde
          </h3>
          <p className="text-xs text-[#533827]/70">
            Controle de vacinas, vermífugo, antipulgas e banho &amp; tosa
          </p>
        </div>

        {pets.length > 0 && !showForm && (
          <button type="button" onClick={openReminderForm} className="club-button club-button-primary shrink-0">
            <Plus aria-hidden="true" className="h-4 w-4" />
            Novo lembrete
          </button>
        )}
      </div>

      {pets.length > 0 && (
        <button
          type="button"
          onClick={scrollToPushSettings}
          className="flex w-full items-center gap-3 rounded-2xl border border-[#C86432]/25 bg-[#F8ECE3]/70 p-3.5 text-left transition-colors hover:border-[#C86432]/50 hover:bg-[#F8ECE3]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#934620]">
            <BellRing aria-hidden="true" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-sm font-bold text-[#533827]">
              Notificações de saúde
            </span>
            <span className="block text-xs text-[#533827]/80">
              {pushStatus.status === "active"
                ? "Avisos ativos neste dispositivo. Toque para testar ou desativar."
                : pushStatus.status === "blocked"
                  ? "Notificações bloqueadas no navegador. Toque para ver como liberar."
                  : pushStatus.status === "unsupported"
                    ? "Este navegador não permite notificações. Toque para entender."
                    : "Toque para ativar e receber os avisos dos lembretes."}
            </span>
          </span>
          <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#934620]" />
        </button>
      )}

      {pets.length > 0 && remindersWithoutPush && (
        <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3]/80 p-3.5">
          <BellRing aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#934620]" />
          <div className="min-w-0 flex-1">
            <p className="font-heading text-sm font-bold text-[#533827]">
              {pendingRemindersCount === 1
                ? "1 lembrete sem aviso ativo"
                : `${pendingRemindersCount} lembretes sem aviso ativo`}
            </p>
            <p className="mt-0.5 text-xs text-[#533827]/80">
              Os avisos por push estão {pushStatus.status === "blocked" ? "bloqueados" : "desativados"} neste
              dispositivo. Ative para não perder as próximas datas.
            </p>
          </div>
          <button type="button" onClick={scrollToPushSettings} className="club-button club-button-secondary">
            Ativar avisos
          </button>
        </div>
      )}

      {pets.length === 0 && (
        <div className="rounded-2xl bg-white p-4 border border-[#DF8A58]/40 flex flex-wrap items-center gap-3 text-sm text-[#533827]/80">
          <Info className="h-5 w-5 text-[#C86432] shrink-0" />
          <p>
            Cadastre um pet para criar lembretes de saúde.
          </p>
          {onGoToPets && (
            <button type="button" onClick={onGoToPets} className="club-button club-button-secondary">
              Ir para Identidade Digital Pet
            </button>
          )}
        </div>
      )}

      {/* New Reminder Form */}
      {showForm && pets.length > 0 && (
        <form
          onSubmit={handleCreateReminder}
          className="rounded-2xl bg-white p-5 shadow-card border border-[#533827]/10 space-y-3.5"
        >
          <h4 className="font-heading text-sm font-bold text-[#533827]">
            Cadastrar Lembrete de Saúde
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reminder-pet" className="block text-xs font-semibold text-[#533827] mb-1">
                Pet *
              </label>
              <select
                id="reminder-pet"
                value={petId}
                onChange={(e) => setPetId(e.target.value)}
                required
                className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
              >
                {pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.species === "Gato" ? "🐱" : "🐶"} {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="reminder-category" className="block text-xs font-semibold text-[#533827] mb-1">
                Categoria *
              </label>
              <select
                id="reminder-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="reminder-title" className="block text-xs font-semibold text-[#533827] mb-1">
              Título / Cuidado *
            </label>
            <input
              type="text"
              required
              id="reminder-title"
              value={title}
              autoFocus
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? "reminder-title-error" : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleError("");
              }}
              placeholder="Ex.: Vacina V10, Simparic, Banho & Tosa"
              className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:bg-white focus:outline-hidden"
            />
            {titleError && <p id="reminder-title-error" role="alert" className="mt-1 text-sm text-[#934620]">{titleError}</p>}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(CATEGORY_SUGGESTIONS[category] || []).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => { setTitle(sug); setTitleError(""); }}
                  className="rounded-full bg-[#FAF7F2] hover:bg-[#DF8A58]/15 border border-[#533827]/10 min-h-11 px-3 text-xs font-semibold text-[#533827]"
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="reminder-done-date" className="block text-xs font-semibold text-[#533827] mb-1">
                Data realizada
              </label>
              <input
                type="date"
                id="reminder-done-date"
                value={doneDate}
                onChange={(e) => setDoneDate(e.target.value)}
                className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="reminder-due-date" className="block text-xs font-semibold text-[#533827] mb-1">
                Próxima data *
              </label>
              <input
                type="date"
                required
                id="reminder-due-date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="reminder-advance" className="block text-xs font-semibold text-[#533827] mb-1">
                Notificar antes
              </label>
              <select
                id="reminder-advance"
                value={notifyDaysBefore}
                onChange={(e) => setNotifyDaysBefore(Number(e.target.value))}
                className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
              >
                <option value={0}>No próprio dia</option>
                <option value={1}>1 dia antes (padrão)</option>
                <option value={2}>2 dias antes</option>
                <option value={3}>3 dias antes</option>
                <option value={7}>7 dias antes</option>
              </select>
              <p className="mt-1 text-[11px] text-[#533827]/65">
                Um aviso por ocorrência, no fuso de São Paulo.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="reminder-recurrence" className="flex items-center gap-1 text-xs font-semibold text-[#533827] mb-1">
                <Repeat aria-hidden="true" className="h-3.5 w-3.5 text-[#C86432]" />
                Repetir
              </label>
              <select
                id="reminder-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceUnit)}
                className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
              >
                <option value="none">Não repetir</option>
                <option value="days">A cada dia(s)</option>
                <option value="weeks">A cada semana(s)</option>
                <option value="months">A cada mês(es)</option>
                <option value="years">A cada ano(s)</option>
              </select>
            </div>
            {recurrence !== "none" && (
              <div>
                <label htmlFor="reminder-recurrence-days" className="block text-xs font-semibold text-[#533827] mb-1">
                  Intervalo ({RECURRENCE_LABELS[recurrence]})
                </label>
                <input
                  id="reminder-recurrence-days"
                  type="number"
                  min={1}
                  max={365}
                  value={recurrenceDays}
                  onChange={(e) => setRecurrenceDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reminder-notes" className="block text-xs font-semibold text-[#533827] mb-1">
              Observações
            </label>
            <input
              type="text"
              id="reminder-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Clínica Vet Amiga • Lote / Dose"
              className="w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#533827] focus:border-[#C86432] focus:outline-hidden"
            />
          </div>

          {formError && (
            <p role="alert" className="text-sm text-[#934620]">{formError}</p>
          )}

          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={saving || loadingReminders || Boolean(listError)}
              className="club-button club-button-primary flex-1"
            >
              {saving ? "Salvando..." : "Salvar Lembrete"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormError("");
                setTitleError("");
              }}
              disabled={saving}
              className="club-button club-button-secondary"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}


      {pets.length > 0 && (
        <div className="space-y-3">
          {!loadingReminders && !listError && (
            <div className="grid grid-cols-3 gap-2" aria-label="Filtrar por vencimento" role="group">
              {dueGroups.filter(({ key }) => key !== "done").map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filterDue === key}
                  onClick={() => { setFilterDue((current) => current === key ? null : key); setPage(1); }}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold sm:text-sm ${
                    filterDue === key ? "border-[#934620] bg-[#F8ECE3] text-[#773719]" : "border-[#533827]/15 bg-white"
                  }`}
                >
                  <span className="font-heading text-xl font-bold">{groups[key].length}</span>
                  {label}
                </button>
              ))}
            </div>
          )}
          {pets.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="health-pet-filter" className="text-sm font-semibold">Filtrar por pet</label>
              <select
                id="health-pet-filter"
                value={filterPet}
                onChange={(e) => { setFilterPet(e.target.value); setPage(1); }}
                className="min-h-11 rounded-xl border border-[#533827]/20 bg-white px-3 text-sm"
              >
                <option value="">Todos os pets</option>
                {pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}
              </select>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por categoria">
            {["Todos", ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={filterCategory === cat}
                onClick={() => { setFilterCategory(cat); setPage(1); }}
                className={`min-h-11 rounded-full border px-3.5 text-xs font-semibold ${
                  filterCategory === cat
                    ? "border-[#9D4825] bg-[#9D4825] text-white"
                    : "border-[#533827]/15 bg-white text-[#533827] hover:border-[#DF8A58]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {pets.length > 0 && !loadingReminders && !listError && (
        <ReminderCalendar reminders={matchingReminders} />
      )}

      {/* Reminders List */}
      <div className="space-y-2.5">
        {listError ? (
          <div className="rounded-2xl border border-[#533827]/10 bg-white p-4">
            <p role="alert" className="text-sm">{listError}</p>
            <button type="button" className="club-button club-button-secondary mt-2" onClick={fetchReminders}>Tentar novamente</button>
          </div>
        ) : pets.length === 0 ? null : loadingReminders ? (
          <div role="status" className="rounded-2xl bg-white p-6 text-center text-xs text-[#533827]/60 border border-[#533827]/10">
            Carregando lembretes...
          </div>
        ) : pageGroups.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center border border-[#533827]/10">
            <CalendarClock className="h-8 w-8 text-[#DF8A58] mx-auto mb-2" />
            <p className="font-heading text-sm font-bold text-[#533827]">
              {reminders.length ? "Nenhum lembrete para estes filtros" : "Nenhum lembrete por aqui ainda"}
            </p>
            {reminders.length > 0 ? (
              <button type="button" className="club-button club-button-secondary mt-3" onClick={() => {
                setFilterDue(null);
                setFilterCategory("Todos");
                setFilterPet("");
                setPage(1);
              }}>
                Limpar filtros
              </button>
            ) : (
              <button type="button" className="club-button club-button-primary mt-3" onClick={openReminderForm}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Criar primeiro lembrete
              </button>
            )}
          </div>
        ) : (
          pageGroups.map(({ key, label, reminders }) => (
            <section key={key} className="space-y-2" aria-labelledby={`reminders-${key}`}>
              <h3 id={`reminders-${key}`} className="font-heading text-sm font-bold">{label}</h3>
              {reminders.map((rem) => {
                const badge = getDueBadge(rem.nextDueDate, rem.completed, today);
                return (
                  <div
                    key={rem.id}
                    className={`rounded-2xl bg-white p-4 shadow-xs border transition-all flex items-start gap-3 ${
                      rem.completed
                        ? "border-[#8C9A76]/30 opacity-75"
                        : "border-[#533827]/10"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleReminderAction(rem, "PATCH")}
                      disabled={Boolean(pendingReminderId)}
                      className="club-icon-button disabled:opacity-50"
                      aria-label={rem.completed ? `Reabrir ${rem.title}` : `Concluir ${rem.title}`}
                    >
                      {rem.completed ? (
                        <CheckCircle2 className="h-6 w-6 fill-[#8C9A76]/20 text-[#8C9A76]" />
                      ) : (
                        <Circle className="h-6 w-6 text-[#533827]/35" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#C86432] bg-[#C86432]/10 px-2 py-0.5 rounded-full">
                          {rem.category}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.bg}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-semibold text-[#533827]/70">
                          {rem.pet.species === "Gato" ? "🐱" : "🐶"} {rem.pet.name}
                        </span>
                      </div>

                      <p
                        className={`font-heading text-sm font-bold mt-1 ${
                          rem.completed
                            ? "line-through text-[#533827]/60"
                            : "text-[#533827]"
                        }`}
                      >
                        {rem.title}
                      </p>

                      <div className="flex items-center gap-3 flex-wrap text-[11px] text-[#533827]/70 mt-1">
                        <span>
                          Próxima: <strong>{formatShortDate(rem.nextDueDate)}</strong>
                        </span>
                        {rem.doneDate && (
                          <span>Última: {formatShortDate(rem.doneDate)}</span>
                        )}
                        {!rem.completed && (
                          <span className={`inline-flex items-center gap-1 font-semibold ${rem.notified ? "text-[#4d6840]" : "text-[#533827]/70"}`}>
                            <BellRing aria-hidden="true" className="h-3 w-3" />
                            {rem.notified ? "Aviso enviado" : `Aviso ${rem.notifyDaysBefore}d antes`}
                          </span>
                        )}
                      </div>

                      {rem.recurrence !== "none" && rem.recurrenceDays > 0 && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#8C9A76]">
                          <Repeat aria-hidden="true" className="h-3 w-3" />
                          {recurrenceLabel(rem.recurrence, rem.recurrenceDays)}
                        </p>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px]">
                        <a
                          href={`/api/reminders/${rem.id}/ics`}
                          className="inline-flex items-center gap-1 font-semibold text-[#934620] underline"
                        >
                          <CalendarPlus aria-hidden="true" className="h-3.5 w-3.5" />
                          Baixar .ics
                        </a>
                        {rem.nextDueDate && googleCalendarUrl({
                          title: rem.title,
                          category: rem.category,
                          nextDueDate: rem.nextDueDate,
                          notes: rem.notes,
                        }) && (
                          <a
                            href={googleCalendarUrl({
                              title: rem.title,
                              category: rem.category,
                              nextDueDate: rem.nextDueDate,
                              notes: rem.notes,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#934620] underline"
                          >
                            Google Agenda
                          </a>
                        )}
                      </div>

                      {rem.notes && (
                        <p className="text-[11px] text-[#533827]/75 mt-1 italic">
                          {rem.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleReminderAction(rem, "DELETE")}
                      disabled={Boolean(pendingReminderId)}
                      className="club-icon-button hover:text-[#934620] disabled:opacity-50"
                      aria-label={`Excluir ${rem.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </section>
          ))
        )}
      </div>

      {!listError && !loadingReminders && pets.length > 0 && (
        <PaginationControls page={page} totalPages={totalPages} label="Paginação de lembretes" onPageChange={setPage} />
      )}

      <PushSettings pushStatus={pushStatus} />

      {/* Monthly Routine Checklist */}
      <div className="rounded-2xl bg-white p-5 shadow-card border border-[#533827]/10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-base font-bold text-[#533827] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#8C9A76]" />
              Checklist Mensal de Rotina
            </h3>
            <p className="text-xs text-[#533827]/70">
              Cuidados preventivos salvos na sua conta
            </p>
          </div>
          <span className="rounded-full bg-[#8C9A76]/15 px-3 py-1 text-xs font-bold text-[#533827]">
            {completedChecklistCount}/{MONTHLY_HEALTH_CHECKLIST.length}
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-[#FAF7F2] overflow-hidden border border-[#533827]/10">
          <div
            className="h-full bg-[#8C9A76] transition-all duration-300"
            style={{
              width: `${Math.round(
                (completedChecklistCount / MONTHLY_HEALTH_CHECKLIST.length) *
                  100
              )}%`,
            }}
          />
        </div>

        <div className="space-y-2.5">
          {MONTHLY_HEALTH_CHECKLIST.map((item) => {
            const done = Boolean(checklistProgress[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleChecklist(item.key, !done)}
                className={`w-full text-left rounded-xl p-3 border transition-all flex items-start gap-3 ${
                  done
                    ? "bg-[#8C9A76]/10 border-[#8C9A76]/35"
                    : "bg-[#FAF7F2]/60 border-[#533827]/10 hover:border-[#DF8A58]"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-5 w-5 text-[#8C9A76] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-5 w-5 text-[#533827]/35 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold ${
                        done
                          ? "line-through text-[#533827]/65"
                          : "text-[#533827]"
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="text-[10px] font-semibold text-[#C86432] bg-white px-2 py-0.5 rounded-full border border-[#C86432]/20 shrink-0">
                      {item.frequency}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#533827]/70 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
