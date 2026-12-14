import Link from "next/link";
import { ArrowRight, PawPrint } from "lucide-react";

export default function LandingCta({ loggedIn, freeSignup = false }: { loggedIn: boolean; freeSignup?: boolean }) {
  const href = loggedIn ? "/app" : "/cadastro";
  const label = loggedIn ? "Abrir meu clube" : "Cadastrar meu pet grátis";
  return (
    <section className="bg-[#533827]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-3xl border border-[#FAF7F2]/15 px-6 py-10 text-center sm:px-10">
          <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-16 h-52 w-52 rounded-full border border-dashed border-[#DF8A58]/40" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-12 h-60 w-60 rounded-full border border-dashed border-[#8C9A76]/40" />
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2]/10 text-[#DF8A58]"><PawPrint aria-hidden="true" className="h-6 w-6" /></span>
          <h2 className="mx-auto mt-4 max-w-2xl font-heading text-3xl font-bold tracking-tight text-[#FAF7F2] sm:text-4xl">Seu pet protegido. Sua tranquilidade em dia.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#FAF7F2]/80 sm:text-base">Crie a Identidade Digital Pet e deixe os contatos prontos para quem encontrar seu pet. Sem cartão de crédito. Sem precisar baixar aplicativo.</p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href={href} className="club-button min-h-13 bg-[#FAF7F2] px-6 text-base text-[#533827] hover:bg-white">{label}<ArrowRight aria-hidden="true" className="h-5 w-5" /></Link>
            <Link href="/login" className="inline-flex min-h-11 items-center text-sm font-bold text-[#FAF7F2] underline decoration-[#DF8A58] decoration-2 underline-offset-4">{loggedIn ? "Entrar em outra conta" : "JÁ tenho conta"}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
