"use client";

import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/**
 * Campo de formulário do admin com dica e erro acessíveis.
 * O filho deve ser um único elemento (input/select/textarea).
 */
export default function AdminFormField({
  id,
  label,
  hint,
  error,
  required = false,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const field = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id,
        required,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })
    : children;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}{required && " *"}
      </label>
      {field}
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-[#533827]/65">{hint}</p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-semibold text-[#934620]">{error}</p>
      )}
    </div>
  );
}
