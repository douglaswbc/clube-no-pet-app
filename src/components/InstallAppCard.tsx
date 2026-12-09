"use client";

import { notify } from "@/lib/toast";
import { Download, Share, Smartphone } from "lucide-react";
import { useInstallPrompt } from "@/lib/use-install-prompt";

export default function InstallAppCard() {
  const { installed, isIOS, canInstall, install } = useInstallPrompt();

  if (installed) return null;

  return (
    <section
      className="space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5"
      aria-labelledby="install-app-heading"
    >
      <h3 id="install-app-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
        <Smartphone aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Instalar o aplicativo
      </h3>
      {canInstall ? (
        <>
          <p className="text-sm text-[#533827]/80">
            Adicione o Clube Nó Pet à tela inicial para abrir mais rápido e receber notificações.
          </p>
          <button
            type="button"
            className="club-button club-button-secondary"
            onClick={() => {
              void install()
                .then((accepted) => {
                  if (accepted) notify.success("Aplicativo instalado. Abra pelo ícone do Clube Nó Pet.");
                })
                .catch(() => notify.error("Não foi possível abrir a instalação do aplicativo."));
            }}
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            Instalar aplicativo
          </button>
        </>
      ) : isIOS ? (
        <div className="space-y-2 text-sm text-[#533827]/80">
          <p className="flex items-center gap-2 font-semibold text-[#533827]">
            <Share aria-hidden="true" className="h-4 w-4 text-[#934620]" />
            No iPhone ou iPad
          </p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Abra esta página no Safari.</li>
            <li>Toque em <strong>Compartilhar</strong>.</li>
            <li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>
          </ol>
          <p className="text-xs text-[#533827]/70">
            As notificações de saúde só funcionam quando o app é aberto pelo ícone instalado.
          </p>
        </div>
      ) : (
        <p className="text-sm text-[#533827]/80">
          No navegador, abra o menu e escolha <strong>Instalar aplicativo</strong> ou
          <strong> Adicionar à tela inicial</strong>. O recurso aparece quando o navegador oferece suporte.
        </p>
      )}
    </section>
  );
}
