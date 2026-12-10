import {
  BellRing,
  CalendarClock,
  Check,
  Cookie,
  FileWarning,
  Footprints,
  HeartPulse,
  IdCard,
  Leaf,
  LockKeyhole,
  MapPin,
  QrCode,
  Smartphone,
  Sparkles,
  Syringe,
  Users,
} from "lucide-react";

const pains = [
  {
    icon: CalendarClock,
    title: "A vacina vence e você só lembra depois",
    text: "Datas na caderneta, no celular e na cabeça. Quando junta, alguma sempre escapa.",
  },
  {
    icon: FileWarning,
    title: "Na hora do aperto, a ficha não está à mão",
    text: "Se o pet se perder, quem encontrar precisa de contato e informações rápidas.",
  },
  {
    icon: Footprints,
    title: "O passeio vira disputa com a guia",
    text: "Sem um passo a passo, cada saída é uma nova tentativa de adivinhar o que funciona.",
  },
  {
    icon: Cookie,
    title: "Receita da internet sem saber se pode",
    text: "Ingredientes, porções e preparo precisam de cuidado — principalmente para cães e gatos.",
  },
];

const features = [
  {
    icon: IdCard,
    title: "RG Oficial Pet",
    text: "Uma ficha bonita e completa com foto, tutor, vacinas, alergias e contatos. Gere o QR Code, baixe em PNG ou PDF e ative o modo perdido quando precisar.",
    chips: ["QR Code", "Modo perdido", "Localizações"],
  },
  {
    icon: MapPin,
    title: "Encontrou este pet?",
    text: "Quem achar seu pet pode enviar a localização em um toque, sem cadastro. O tutor recebe no push e acompanha cada avistamento no RG, com controle de privacidade.",
    chips: ["Geolocalização", "Push", "LGPD"],
  },
  {
    icon: HeartPulse,
    title: "Saúde em dia",
    text: "Seis verificações mensais, histórico de vacinas com anexo, controle de peso e lembretes por e-mail e notificação.",
    chips: ["6 verificações", "Push e e-mail", "Histórico"],
  },
  {
    icon: Footprints,
    title: "Passeio positivo",
    text: "Quatro etapas para ajustar a coleira, conduzir com calma e lidar com imprevistos no caminho.",
    chips: ["4 etapas", "Checklist"],
  },
  {
    icon: Cookie,
    title: "Petiscos naturais",
    text: "Oito receitas para cães e gatos, com ingredientes, modo de preparo e dicas de conservação.",
    chips: ["8 receitas", "Favoritos"],
  },
  {
    icon: Smartphone,
    title: "Instalável no celular",
    text: "Adicione o clube à tela inicial e abra como um aplicativo, sem passar pela loja de apps.",
    chips: ["PWA", "Tela inicial"],
  },
  {
    icon: LockKeyhole,
    title: "Seus dados sob controle",
    text: "Exporte tudo em CSV e exclua a conta quando quiser, direto na aba Conta.",
    chips: ["LGPD", "Exportar", "Excluir"],
  },
];

const steps = [
  {
    icon: QrCode,
    title: "Assine pela Hotmart",
    text: "Escolha entre o mensal e o anual e finalize o pagamento no ambiente seguro da Hotmart.",
  },
  {
    icon: Syringe,
    title: "Ative seu acesso",
    text: "Com o e-mail da compra em mãos, crie sua senha usando o código enviado pela Hotmart.",
  },
  {
    icon: Smartphone,
    title: "Comece pelo celular",
    text: "Instale na tela inicial, cadastre seu pet e receba o primeiro lembrete de saúde.",
  },
];

const audience = [
  {
    icon: Leaf,
    title: "Quem quer sair do improviso",
    text: "Para tutores que já cansaram de procurar datas de vacina em três lugares diferentes.",
  },
  {
    icon: BellRing,
    title: "Quem tem rotina apertada",
    text: "Para quem precisa de um aviso na hora certa, sem depender da memória.",
  },
  {
    icon: Users,
    title: "Quem divide os cuidados",
    text: "Para famílias que querem a mesma ficha e os mesmos combinados para o pet.",
  },
];

export function LandingPains() {
  return (
    <section aria-labelledby="dores-titulo" className="border-y border-[#533827]/10 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">A rotina real</p>
          <h2 id="dores-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
            Você reconhece esta cena?
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#533827]/80">
            Cuidar de um pet é simples no coração e complicado na organização. O clube existe para
            tirar esse peso das suas costas.
          </p>
        </div>

        <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pains.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="mt-3 font-heading text-base font-bold text-[#533827]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#533827]/75">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function LandingFeatures() {
  return (
    <section id="recursos" className="scroll-mt-20 bg-[#FAF7F2]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">O que tem dentro</p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
              Um clube, cuidado do começo ao fim.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#533827]/80">
              Conteúdo organizado para consultar em segundos, na tela do celular, na hora em que a
              dúvida aparece.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#8C9A76]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#4D6840]">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            Sem curso longo, sem enrolação
          </span>
        </div>

        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text, chips }) => (
            <article
              key={title}
              className="rounded-2xl border border-[#533827]/10 bg-white p-6 shadow-artesanal"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-heading text-xl font-bold text-[#533827]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#533827]/75">{text}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <li
                    key={chip}
                    className="inline-flex items-center gap-1 rounded-full border border-[#533827]/10 bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#533827]/75"
                  >
                    <Check aria-hidden="true" className="h-3 w-3 text-[#4D6840]" />
                    {chip}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingHowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-20 border-y border-[#533827]/10 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Do pagamento ao primeiro pet</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
            Em três passos, o clube é seu.
          </h2>
        </div>

        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="relative rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-6">
              <span className="absolute -top-4 left-6 flex h-8 min-w-8 items-center justify-center rounded-full bg-[#533827] px-2 font-heading text-sm font-bold text-[#FAF7F2]">
                {index + 1}
              </span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#934620] shadow-xs">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#533827]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#533827]/75">{text}</p>
            </li>
          ))}
        </ol>

        <p className="mt-8 text-center text-sm text-[#533827]/70">
          Já comprou?{" "}
          <a href="/login" className="font-bold text-[#934620] underline">
            Ative seu acesso aqui
          </a>
          .
        </p>
      </div>
    </section>
  );
}

export function LandingAudience() {
  return (
    <section aria-labelledby="para-quem-titulo" className="bg-[#FAF7F2]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Para quem é</p>
            <h2 id="para-quem-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
              Feito para quem trata o pet como família.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#533827]/80">
              Se você já se pegou procurando a data da vacina no WhatsApp, o clube foi feito para
              você. É simples de começar e fácil de manter.
            </p>
            <div className="mt-6 flex items-center gap-3 rounded-2xl border border-[#8C9A76]/30 bg-[#F3F5EE] p-4">
              <img
                src="/images/logo.png"
                alt=""
                className="h-12 w-12 shrink-0 rounded-full border border-[#C86432]/40 bg-white object-cover"
              />
              <p className="text-sm leading-relaxed text-[#3F4A32]">
                <strong className="font-heading">Feito à mão, com nó e afeto.</strong> O Clube Nó Pet
                nasceu no Ateliê Nó Pet, que produz coleiras artesanais sob medida.
              </p>
            </div>
          </div>

          <ul className="grid gap-4 sm:grid-cols-1">
            {audience.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4 rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-artesanal">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8C9A76]/20 text-[#4D6840]">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-heading text-base font-bold text-[#533827]">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#533827]/75">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
