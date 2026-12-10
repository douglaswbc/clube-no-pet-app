"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

type ConfirmHandler = (options: ConfirmOptions) => Promise<boolean>;

let confirmHandler: ConfirmHandler | null = null;

/**
 * Confirmação padrão do sistema, no lugar de window.confirm. O diálogo nativo é
 * usado apenas como último recurso quando o componente ainda não está montado.
 */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (confirmHandler) return confirmHandler(options);
  if (typeof window === "undefined") return Promise.resolve(false);
  const message = options.description ? `${options.title}\n\n${options.description}` : options.title;
  return Promise.resolve(window.confirm(message));
}

export default function ConfirmDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const [options, setOptions] = useState<ConfirmOptions | null>(null);

  useEffect(() => {
    confirmHandler = (next) =>
      new Promise<boolean>((resolve) => {
        resolverRef.current?.(false);
        resolverRef.current = resolve;
        setOptions(next);
      });

    return () => {
      confirmHandler = null;
      resolverRef.current?.(false);
      resolverRef.current = null;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (options && !dialog.open) dialog.showModal();
    if (!options && dialog.open) dialog.close();
  }, [options]);

  function settle(value: boolean) {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    resolve?.(value);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-dialog-title"
      aria-describedby={options?.description ? "confirm-dialog-description" : undefined}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#533827]/10 bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
      onCancel={(event) => {
        event.preventDefault();
        settle(false);
      }}
    >
      {options && (
        <>
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                options.tone === "danger"
                  ? "bg-[#F8ECE3] text-[#934620]"
                  : "bg-[#8C9A76]/15 text-[#4d6840]"
              }`}
            >
              {options.tone === "danger" ? (
                <AlertTriangle aria-hidden="true" className="h-5 w-5" />
              ) : (
                <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2 id="confirm-dialog-title" className="font-heading text-lg font-bold">
                {options.title}
              </h2>
              {options.description && (
                <p id="confirm-dialog-description" className="mt-1 text-sm text-[#533827]/80">
                  {options.description}
                </p>
              )}
            </div>
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="club-button club-button-secondary"
              onClick={() => settle(false)}
            >
              {options.cancelLabel ?? "Cancelar"}
            </button>
            <button
              type="button"
              className="club-button club-button-primary"
              onClick={() => settle(true)}
              autoFocus
            >
              {options.confirmLabel ?? "Confirmar"}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
