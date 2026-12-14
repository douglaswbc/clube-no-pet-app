import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Área do parceiro | Clube Nó Pet",
  robots: { index: false, follow: false },
};

export default function ParceiroPage() {
  return (
    <main className="min-h-screen bg-[#FAF7F2] px-4 py-16 text-[#533827]">
      <div className="mx-auto max-w-xl rounded-3xl border border-[#533827]/10 bg-white p-8 text-center shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">área do parceiro</p>
        <h1 className="mt-3 font-heading text-3xl font-bold">Em preparação</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#533827]/80">
          A área do parceiro está sendo preparada. Ela só será habilitada quando tiver autenticação, autorização e funcionalidades reais disponíveis.
        </p>
        <Link href="/" className="club-button club-button-primary mt-6 inline-flex">Voltar ao site</Link>
      </div>
    </main>
  );
}
