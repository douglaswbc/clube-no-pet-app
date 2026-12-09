import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, PawPrint } from "lucide-react";
import { getLegalSettings, missingLegalFields } from "@/lib/legal";
import { legalPaths } from "@/lib/terms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: true, follow: true },
};

const links = [
  { href: legalPaths.terms, label: "Termos de Uso" },
  { href: legalPaths.privacy, label: "Privacidade" },
  { href: legalPaths.refund, label: "Cancelamento e reembolso" },
];

export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  const settings = await getLegalSettings();
  const incomplete = missingLegalFields(settings).length > 0;

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <header className="border-b border-[#533827]/10 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-heading text-lg font-bold text-[#533827]">
            <PawPrint aria-hidden="true" className="h-5 w-5 text-[#C86432]" />
            Clube Nó Pet
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#934620] underline">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Voltar ao aplicativo
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <nav aria-label="Documentos legais" className="mb-4 flex flex-wrap gap-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full border border-[#533827]/15 bg-white px-3 text-xs font-semibold text-[#533827] hover:bg-[#C86432]/10"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <article className="rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-card sm:p-8">
          {incomplete && (
            <p className="mb-5 rounded-xl border border-[#C86432]/30 bg-[#F8ECE3] p-3 text-xs leading-relaxed text-[#773719]">
              <strong>Documento em revisão.</strong> Alguns dados cadastrais da empresa ainda não foram
              publicados. Se você precisar dessas informações, fale com o suporte antes de contratar.
            </p>
          )}
          <div className="space-y-4 text-sm leading-relaxed text-[#533827] [&_h1]:font-heading [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mt-6 [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-2 [&_ul]:mt-2">
            {children}
          </div>
        </article>
      </main>
    </div>
  );
}
