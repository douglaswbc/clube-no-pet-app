"use client";

import type { MouseEvent, ReactNode } from "react";
import { confirmAction } from "@/components/ConfirmDialog";

/** Botão de submit que pede confirmação antes de enviar o formulário. */
export default function ConfirmSubmitButton({
  className,
  title,
  description,
  confirmLabel,
  danger = false,
  children,
}: {
  className?: string;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  children: ReactNode;
}) {
  async function onClick(event: MouseEvent<HTMLButtonElement>) {
    const confirmed = await confirmAction({ title, description, confirmLabel, tone: danger ? "danger" : "default" });
    if (!confirmed) event.preventDefault();
  }
  return (
    <button type="submit" className={className} onClick={(event) => void onClick(event)}>
      {children}
    </button>
  );
}
