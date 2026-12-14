"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="space-y-3">
      <p>Não foi possível carregar este módulo.</p>
      <button type="button" onClick={reset} className="club-button club-button-secondary">
        Tentar novamente
      </button>
    </div>
  );
}
