import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isExternalUrl } from "@/lib/site";

const navLinks = [
  { href: "#recursos", label: "O que tem dentro" },
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#preco", label: "Preço" },
  { href: "#duvidas", label: "Dúvidas" },
];

export default function LandingHeader({
  loggedIn,
  checkoutUrl,
}: {
  loggedIn: boolean;
  checkoutUrl: string;
}) {
  const primaryHref = loggedIn ? "/app" : checkoutUrl;
  const primaryLabel = loggedIn ? "Abrir meu clube" : "Assinar agora";
  const external = !loggedIn && isExternalUrl(primaryHref);

  return (
    <header className="sticky top-0 z-40 border-b border-[#533827]/10 bg-[#FAF7F2]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="Clube Nó Pet — página inicial">
          <img
            src="/images/logo.png"
            alt=""
            className="h-10 w-10 shrink-0 rounded-full border border-[#C86432]/50 bg-white object-cover"
          />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-heading text-base font-bold text-[#533827]">Clube Nó Pet</span>
            <span className="block truncate text-[10px] font-semibold text-[#C86432]">por Ateliê Nó Pet</span>
          </span>
        </Link>

        <nav aria-label="Seções do site" className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-[#533827]/80 transition-colors hover:bg-[#C86432]/10 hover:text-[#533827]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {!loggedIn && (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-[#533827] underline decoration-[#C86432]/40 decoration-2 underline-offset-4 hover:text-[#934620] sm:px-3"
            >
              Entrar
            </Link>
          )}

          {external ? (
            <a
              href={primaryHref}
              target="_blank"
              rel="noopener noreferrer"
              className="club-button club-button-primary"
            >
              <span className="sm:hidden">{loggedIn ? "Abrir" : "Assinar"}</span>
              <span className="hidden sm:inline">{primaryLabel}</span>
              <ArrowRight aria-hidden="true" className="hidden h-4 w-4 sm:block" />
            </a>
          ) : (
            <Link href={primaryHref} className="club-button club-button-primary">
              <span className="sm:hidden">{loggedIn ? "Abrir" : "Assinar"}</span>
              <span className="hidden sm:inline">{primaryLabel}</span>
              <ArrowRight aria-hidden="true" className="hidden h-4 w-4 sm:block" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
