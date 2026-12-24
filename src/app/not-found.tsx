import Link from "next/link";
import { PawPrint } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="club-card space-y-3 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8ECE3] text-[#934620]">
          <PawPrint aria-hidden="true" className="h-6 w-6" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-brand-brown">Página não encontrada</h1>
        <p className="text-sm text-[#533827]/80">
          Este link não corresponde a uma página ativa do Clube Nó Pet. Se você leu um QR Code, confira se o
          código está completo ou procure outro canal de contato na coleira.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link href="/" className="club-button club-button-primary inline-flex">Voltar ao site</Link>
          <Link href="/login" className="club-button club-button-secondary inline-flex">Entrar na conta</Link>
        </div>
      </div>
    </main>
  );
}
