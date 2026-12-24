"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

/**
 * Diálogo de ação administrativa (confirmação com campos, ex.: motivo).
 * Foco inicial no botão cancelar em ações destrutivas.
 */
export default function AdminActionDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Voltar",
  danger = false,
  busy = false,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      if (danger) cancelRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, danger]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-action-title"
      aria-describedby={description ? "admin-action-description" : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#533827]/10 bg-white p-5 text-[#533827] shadow-xl backdrop:bg-black/45"
    >
      <div className="flex items-start gap-3">
        {danger && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]">
            <AlertTriangle aria-hidden="true" className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <h2 id="admin-action-title" className="font-heading text-lg font-bold">{title}</h2>
          {description && <p id="admin-action-description" className="mt-1 text-sm text-[#533827]/80">{description}</p>}
        </div>
      </div>
      {children && <div className="mt-4 space-y-3">{children}</div>}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button ref={cancelRef} type="button" className="club-button club-button-secondary" disabled={busy} onClick={onClose}>
          {cancelLabel}
        </button>
        <button type="button" className="club-button club-button-primary" disabled={busy} onClick={onConfirm}>
          {busy ? "Confirmando…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
