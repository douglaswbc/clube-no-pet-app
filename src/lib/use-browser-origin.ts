"use client";

import { useEffect, useState } from "react";

/**
 * Origem do navegador (protocolo + host), disponível apenas depois da
 * hidratação. Evita divergência entre o HTML renderizado no servidor e o
 * cliente e mantém a URL pública centralizada na configuração do sistema —
 * nunca em um domínio fixo no código.
 */
export function useBrowserOrigin() {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  return origin;
}
