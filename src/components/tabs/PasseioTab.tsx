"use client";

import { useState } from "react";
import {
  ChevronDown,
  CheckCircle2,
  Circle,
  Footprints,
  Lightbulb,
  Hand,
} from "lucide-react";
import { PASSEIO_STEPS } from "@/data/passeio-steps";

interface PasseioTabProps {
  checklistProgress: Record<string, boolean>;
  onToggleChecklist: (itemKey: string, completed: boolean) => Promise<void>;
}

export default function PasseioTab({
  checklistProgress,
  onToggleChecklist,
}: PasseioTabProps) {
  const [openStep, setOpenStep] = useState<number>(1);

  const completedCount = PASSEIO_STEPS.filter(
    (s) => checklistProgress[s.key]
  ).length;
  const percent = Math.round((completedCount / PASSEIO_STEPS.length) * 100);

  return (
    <div className="space-y-5">
      {/* Intro & Progress Card */}
      <div className="rounded-2xl bg-white p-5 shadow-card border border-[#533827]/10 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-2xl bg-[#C86432]/15 flex items-center justify-center shrink-0">
              <Footprints className="h-6 w-6 text-[#C86432]" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-bold text-[#533827]">
                Guia de Passeio Positivo
              </h2>
              <p className="text-xs text-[#533827]/75 mt-0.5 leading-relaxed">
                Aprenda em 4 etapas como passear com guia frouxa, sem puxões e com ajuste confortável na coleira.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#8C9A76] text-white px-3 py-1 text-xs font-bold shrink-0">
            {completedCount}/{PASSEIO_STEPS.length}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#533827]/75">
            <span>Seu progresso no treino</span>
            <span>{percent}% concluído</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#FAF7F2] overflow-hidden border border-[#533827]/10">
            <div
              className="h-full bg-[#C86432] transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* Highlight: 2-Finger Rule */}
        <div className="rounded-xl bg-[#FAF7F2] border border-[#DF8A58]/40 p-3 flex items-start gap-2.5">
          <Hand className="h-5 w-5 text-[#C86432] shrink-0 mt-0.5" />
          <p className="text-xs text-[#533827]/85 leading-relaxed">
            <strong className="text-[#C86432]">Regra dos 2 Dedos:</strong>{" "}
            Antes de todo passeio, passe 2 dedos entre a coleira e o pescoço do pet. Deve entrar justo, sem apertar e sem sobrar folga para escapar.
          </p>
        </div>
      </div>

      {/* 4 Expandable Accordion Steps */}
      <div className="space-y-3">
        {PASSEIO_STEPS.map((step) => {
          const isOpen = openStep === step.stepNumber;
          const isDone = Boolean(checklistProgress[step.key]);

          return (
            <div
              key={step.key}
              className={`rounded-2xl bg-white border transition-all overflow-hidden shadow-xs ${
                isDone
                  ? "border-[#8C9A76]/45"
                  : isOpen
                    ? "border-[#C86432]/45 shadow-artesanal"
                    : "border-[#533827]/10"
              }`}
            >
              {/* Accordion Header */}
              <button
                type="button"
                onClick={() => setOpenStep(isOpen ? 0 : step.stepNumber)}
                className="w-full p-4 text-left flex items-center gap-3"
              >
                <div
                  className={`h-9 w-9 rounded-xl font-heading font-bold text-sm flex items-center justify-center shrink-0 transition-colors ${
                    isDone
                      ? "bg-[#8C9A76] text-white"
                      : isOpen
                        ? "bg-[#C86432] text-white"
                        : "bg-[#FAF7F2] text-[#C86432] border border-[#C86432]/25"
                  }`}
                >
                  {isDone ? "✓" : step.stepNumber}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C9A76]">
                      {step.badge}
                    </span>
                    <span className="text-[10px] text-[#533827]/55">
                      • {step.duration}
                    </span>
                  </div>
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#533827] mt-0.5">
                    {step.title}
                  </h3>
                  <p className="text-xs text-[#533827]/70 truncate">
                    {step.subtitle}
                  </p>
                </div>

                <ChevronDown
                  className={`h-5 w-5 text-[#533827]/55 shrink-0 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-[#C86432]" : ""
                  }`}
                />
              </button>

              {/* Accordion Body */}
              {isOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-[#533827]/10 space-y-3.5">
                  <p className="text-xs text-[#533827]/85 leading-relaxed pt-2">
                    {step.summary}
                  </p>

                  <div className="space-y-2">
                    {step.instructions.map((inst, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl bg-[#FAF7F2]/80 p-3 border border-[#533827]/5"
                      >
                        <span className="h-5 w-5 rounded-full bg-[#DF8A58]/20 text-[#C86432] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <p className="text-xs text-[#533827] leading-relaxed">
                          {inst}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Pro Tip */}
                  <div className="rounded-xl bg-[#8C9A76]/12 border border-[#8C9A76]/30 p-3 flex items-start gap-2.5">
                    <Lightbulb className="h-4 w-4 text-[#8C9A76] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#533827] leading-relaxed">
                      <strong>Dica do Ateliê:</strong> {step.proTip}
                    </p>
                  </div>

                  {/* Mark Step Complete */}
                  <button
                    type="button"
                    onClick={() => onToggleChecklist(step.key, !isDone)}
                    className={`w-full rounded-xl py-3 px-4 text-xs font-heading font-bold flex items-center justify-center gap-2 transition-all ${
                      isDone
                        ? "bg-[#8C9A76] text-white"
                        : "bg-[#FAF7F2] hover:bg-[#8C9A76]/15 text-[#533827] border border-[#8C9A76]/45"
                    }`}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Etapa Concluída! (Toque para desmarcar)
                      </>
                    ) : (
                      <>
                        <Circle className="h-4 w-4 text-[#8C9A76]" />
                        {step.checklistLabel}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
