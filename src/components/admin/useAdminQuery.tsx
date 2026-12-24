"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { requestJson } from "./shared";

/**
 * Consulta administrativa com debounce de 200ms. Ao trocar a URL (busca/
 * filtros), os dados anteriores são mantidos até a nova resposta chegar —
 * sem flicker de tela vazia. Passe `null` para adiar a consulta (ex.: abas
 * ainda não abertas).
 */
export function useAdminQuery<T>(url: string | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!url) {
      setLoading(false);
      return;
    }
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setLoading(true);
    setError("");
    try {
      const result = await requestJson<T>(url, { cache: "no-store", signal: current.signal });
      if (!current.signal.aborted) setData(result);
    } catch (failure) {
      if (!current.signal.aborted) {
        setError(failure instanceof Error ? failure.message : "Falha ao carregar os dados.");
      }
    } finally {
      if (!current.signal.aborted) setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    if (!url) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => void refresh(), 200);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, [refresh, url]);
  return { data, setData, loading, error, refresh };
}
export function QueryStatus({
  loading,
  error,
  refresh,
}: {
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3" aria-busy={loading}>
      <button
        type="button"
        className="club-button club-button-secondary"
        disabled={loading}
        onClick={() => void refresh()}
      >
        Atualizar
      </button>
      {loading && (
        <p role="status" className="text-sm">
          Carregando…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}{" "}
          <button type="button" className="underline" onClick={() => void refresh()}>
            Tentar novamente
          </button>
        </p>
      )}
    </div>
  );
}
