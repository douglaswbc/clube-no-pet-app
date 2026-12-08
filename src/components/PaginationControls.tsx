import { ChevronLeft, ChevronRight } from "lucide-react";

export default function PaginationControls({
  page, totalPages, label, disabled = false, onPageChange,
}: {
  page: number;
  totalPages: number;
  label: string;
  disabled?: boolean;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={label} className="flex items-center gap-2">
      <button type="button" aria-label="Página anterior" className="club-icon-button disabled:opacity-50"
        disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <span aria-live="polite" className="text-sm">Página {page} de {totalPages}</span>
      <button type="button" aria-label="Próxima página" className="club-icon-button disabled:opacity-50"
        disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)}>
        <ChevronRight aria-hidden="true" />
      </button>
    </nav>
  );
}
