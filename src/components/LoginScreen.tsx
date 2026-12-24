"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BellRing, IdCard, ShieldCheck } from "lucide-react";
import WelcomeAuth from "@/components/WelcomeAuth";

const benefits = [
  {
    icon: IdCard,
    title: "O RG do seu pet sempre à mão",
    text: "Ficha completa com foto, contatos de emergência e QR Code para quem encontrar seu pet.",
  },
  {
    icon: BellRing,
    title: "Nada mais passa do prazo",
    text: "Lembretes de vacinas, antipulgas, consultas e passeios chegam por e-mail e notificação.",
  },
  {
    icon: ShieldCheck,
    title: "Seus dados sob controle",
    text: "Exporte ou exclua a conta quando quiser, direto na aba Conta.",
  },
];

export default function LoginScreen({ freeSignup = false, next }: { freeSignup?: boolean; next?: string }) {
  const router = useRouter();

  return (
    <div className="craft-stitch min-h-screen bg-[#FAF7F2] px-4 py-5">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-heading text-base font-bold text-[#533827]">
          <img
            src="/icons/icon-192x192.png"
            alt=""
            className="h-9 w-9 rounded-full border border-[#C86432]/60 bg-white object-cover"
          />
          Clube Nó Pet
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#934620] underline"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar ao site
        </Link>
      </div>

      <main className="mx-auto mt-6 grid w-full max-w-5xl gap-8 pb-10 lg:mt-14 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <div>
          <div className="mb-6 text-center lg:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8C9A76]/15 px-3 py-1 text-xs font-semibold text-[#533827]">
              Área exclusiva de membros
            </span>
            <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
              Que bom ter você de volta.
            </h1>
            <p className="mt-2 text-sm text-[#533827]/80">
              Entre para cuidar da saúde, da rotina e das memórias do seu pet.
            </p>
          </div>

          <WelcomeAuth
            variant="embedded"
            onAuthenticated={() => {
              router.replace(next ?? "/app");
            }}
          />

          <p className="mt-4 text-center text-xs text-[#533827]/75">
            Ainda não tem conta?{" "}
            <Link href={freeSignup ? `/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}` : "/#preco"} className="font-semibold text-[#934620] underline">
              {freeSignup ? "Cadastre seu pet grátis" : "Conheça o Clube Nó Pet"}
            </Link>
          </p>
        </div>

        <aside className="hidden lg:block">
          <div className="rounded-3xl border border-[#533827]/10 bg-white/70 p-7 shadow-card">
            <div className="flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt="Logotipo do Ateliê Nó Pet"
                className="h-14 w-14 rounded-full border border-[#C86432]/40 bg-[#FAF7F2] object-cover"
              />
              <div>
                <p className="font-heading text-lg font-bold text-[#533827]">Cuidar ficou mais simples</p>
                <p className="text-xs text-[#533827]/70">por Ateliê Nó Pet</p>
              </div>
            </div>

            <ul className="mt-6 space-y-5">
              {benefits.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-heading text-sm font-bold text-[#533827]">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#533827]/80">{text}</p>
                  </div>
                </li>
              ))}
            </ul>

            <Link
              href="/#recursos"
              className="mt-7 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#934620] underline"
            >
              Ver o que tem dentro do clube
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </main>
    </div>
  );
}
