interface LegalValueProps {
  /** Rótulo usado no marcador quando o campo ainda não foi preenchido. */
  label: string;
  value: string;
}

/**
 * Exibe um dado cadastral dos documentos legais. Sem valor preenchido, mostra
 * o marcador correspondente para deixar claro o que falta publicar.
 */
export default function LegalValue({ label, value }: LegalValueProps) {
  const filled = value.trim();
  if (filled) return <strong>{filled}</strong>;
  return (
    <strong
      className="rounded bg-[#F8ECE3] px-1 text-[#773719]"
      title="Dado ainda não publicado pela empresa."
    >
      {`[PREENCHER: ${label}]`}
    </strong>
  );
}
