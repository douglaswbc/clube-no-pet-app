import Link from "next/link";
import { ExternalLink, Mail, PawPrint } from "lucide-react";

export default function LandingFooter({
  companyName,
  cnpj,
  supportEmail,
  storeUrl,
  affiliateHref,
}: {
  companyName: string;
  cnpj: string;
  supportEmail: string;
  storeUrl: string;
  affiliateHref: string;
}) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#533827]/10 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Clube Nó Pet — página inicial">
            <img
              src="/images/logo.png"
              alt=""
              className="h-10 w-10 rounded-full border border-[#C86432]/50 bg-[#FAF7F2] object-cover"
            />
            <span className="leading-tight">
              <span className="block font-heading text-base font-bold text-[#533827]">Clube Nó Pet</span>
              <span className="block text-[10px] font-semibold text-[#C86432]">por Ateliê Nó Pet</span>
            </span>
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#533827]/75">
            O espaço exclusivo para tutores de cães e gatos que querem cuidar com carinho, organização
            e tranquilidade.
          </p>
        </div>

        <nav aria-label="Navegação do rodapé">
          <p className="font-heading text-sm font-bold text-[#533827]">O clube</p>
          <ul className="mt-3 space-y-2 text-sm text-[#533827]/75">
            <li><a href="#recursos" className="hover:text-[#934620] hover:underline">O que tem dentro</a></li>
            <li><a href="#como-funciona" className="hover:text-[#934620] hover:underline">Como funciona</a></li>
            <li><a href="#preco" className="hover:text-[#934620] hover:underline">Preço</a></li>
            <li><a href="#afiliados" className="hover:text-[#934620] hover:underline">Afiliados</a></li>
            <li><a href="#duvidas" className="hover:text-[#934620] hover:underline">Dúvidas</a></li>
            <li><Link href={affiliateHref} className="hover:text-[#934620] hover:underline">Seja afiliado</Link></li>
            <li><Link href="/login" className="hover:text-[#934620] hover:underline">Entrar</Link></li>
          </ul>
        </nav>

        <nav aria-label="Documentos legais">
          <p className="font-heading text-sm font-bold text-[#533827]">Documentos</p>
          <ul className="mt-3 space-y-2 text-sm text-[#533827]/75">
            <li><Link href="/legal/termos" className="hover:text-[#934620] hover:underline">Termos de Uso</Link></li>
            <li><Link href="/legal/privacidade" className="hover:text-[#934620] hover:underline">Política de Privacidade</Link></li>
            <li><Link href="/legal/reembolso" className="hover:text-[#934620] hover:underline">Cancelamento e reembolso</Link></li>
          </ul>
        </nav>

        <div>
          <p className="font-heading text-sm font-bold text-[#533827]">Suporte</p>
          <ul className="mt-3 space-y-2 text-sm text-[#533827]/75">
            <li>
              {supportEmail ? (
                <a href={`mailto:${supportEmail}`} className="inline-flex items-center gap-1.5 hover:text-[#934620] hover:underline">
                  <Mail aria-hidden="true" className="h-4 w-4" />
                  {supportEmail}
                </a>
              ) : (
                <Link href="/legal/privacidade" className="inline-flex items-center gap-1.5 hover:text-[#934620] hover:underline">
                  <Mail aria-hidden="true" className="h-4 w-4" />
                  Canais de atendimento
                </Link>
              )}
            </li>
            <li>
              <a
                href={storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#934620] hover:underline"
              >
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
                Loja Ateliê Nó Pet
              </a>
            </li>
            <li>
              <Link href="/login" className="hover:text-[#934620] hover:underline">Área de membros</Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#533827]/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-[11px] text-[#533827]/65 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-center gap-1.5">
            <PawPrint aria-hidden="true" className="h-3.5 w-3.5 text-[#C86432]" />
            © {year} {companyName || "Ateliê Nó Pet"}. Todos os direitos reservados.
          </p>
          <p>{cnpj ? `CNPJ ${cnpj}` : "Pagamento processado com segurança."}</p>
        </div>
      </div>
    </footer>
  );
}
