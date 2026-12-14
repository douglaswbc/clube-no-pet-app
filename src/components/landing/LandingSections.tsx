import { BellRing, CalendarClock, Check, Cookie, FileWarning, Footprints, HeartPulse, IdCard, LockKeyhole, MapPin, QrCode, ShieldCheck, Smartphone, Sparkles, Syringe, Users } from "lucide-react";

const pains = [
  { icon: FileWarning, title: "Quem encontrou seu pet precisa agir rápido", text: "Sem contato visível, a pessoa não sabe para quem ligar nem quais cuidados o pet precisa." },
  { icon: MapPin, title: "Um aviso pode chegar tarde", text: "Quando alguém encontra seu pet, cada minuto importa. Você precisa receber o alerta no celular." },
  { icon: CalendarClock, title: "A rotina de saúde se perde", text: "Vacinas, consultas e cuidados ficam espalhados. Quando junta, alguma data escapa." },
  { icon: Cookie, title: "Informações importantes ficam soltas", text: "Peso, alergias, veterinário e Orientações acabam em papéis, fotos e conversas." },
];

const features = [
  { icon: IdCard, title: "Identidade Digital Pet", text: "Ficha completa com foto, responsáveis, contatos e QR Code. Não é documento oficial governamental: é uma identificação prática para o dia a dia.", chips: ["QR Code", "Contatos", "PDF/PNG"] },
  { icon: MapPin, title: "Alerta de localização", text: "Quem acessa a identificação pode compartilhar a localização após ação explícita e consentimento. Você recebe o aviso e decide os próximos passos.", chips: ["Com consentimento", "Sem GPS contínuo"] },
  { icon: ShieldCheck, title: "Modo pet perdido", text: "Ative o alerta na ficha. A página pública mostra a mensagem e os contatos que você autorizou compartilhar.", chips: ["Você controla", "Dados públicos mínimos"] },
  { icon: HeartPulse, title: "Saúde e rotina", text: "Lembretes, vacinas, peso e histórico em um só lugar, com avisos por e-mail e notificação quando configurados.", chips: ["Lembretes", "Histórico"] },
  { icon: Footprints, title: "Passeio positivo", text: "Guia prático para conduzir com calma e segurança no dia a dia.", chips: ["Guia", "Checklist"] },
  { icon: Cookie, title: "Petiscos naturais", text: "Receitas simples para cães e gatos, com ingredientes e preparo.", chips: ["Receitas", "Favoritos"] },
];

const steps = [
  { icon: QrCode, title: "Cadastre seu pet", text: "Crie a conta grátis, preencha a Identidade Digital Pet e gere o QR Code." },
  { icon: Smartphone, title: "Use na rotina", text: "Registre saúde, contatos e preferências. Se perder o pet, ative o modo perdido." },
  { icon: MapPin, title: "Receba o alerta", text: "Se alguém acessar a identificação e autorizar a localização, você recebe o aviso no Clube." },
];

const audience = [
  { icon: Users, title: "Quem quer prevenção", text: "Para tutores que querem deixar contatos e informações prontos antes de uma emergência." },
  { icon: BellRing, title: "Quem precisa de rotina", text: "Para quem quer lembretes e histórico sem depender da memória." },
  { icon: ShieldCheck, title: "Quem valoriza privacidade", text: "Você escolhe o que aparece na página pública e quando compartilhar dados." },
];

export function LandingPains() {
  return (
    <section aria-labelledby="dores-titulo" className="border-y border-[#533827]/10 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Para a rotina real</p>
          <h2 id="dores-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">Proteção prática, sem promessas irreais.</h2>
          <p className="mt-3 text-base leading-relaxed text-[#533827]/80">O Clube Nó Pet ajuda você a organizar identificação, contatos e saúde do pet. A localização depende de alguém acessar a identificação e autorizar o compartilhamento.</p>
        </div>
        <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pains.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]"><Icon aria-hidden="true" className="h-5 w-5" /></span>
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
    <section id="beneficios" className="scroll-mt-20 bg-[#FAF7F2]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">O que tem dentro</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">Identificação, alerta e rotina no mesmo lugar.</h2>
          <p className="mt-3 text-base leading-relaxed text-[#533827]/80">Tudo pensado para ser útil no celular, com linguagem clara e controle do tutor sobre os dados compartilhados.</p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text, chips }) => (
            <article key={title} className="rounded-2xl border border-[#533827]/10 bg-white p-6 shadow-artesanal">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]"><Icon aria-hidden="true" className="h-5 w-5" /></span>
              <h3 className="mt-4 font-heading text-xl font-bold text-[#533827]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#533827]/75">{text}</p>
              <ul className="mt-4 flex flex-wrap gap-2">{chips.map((chip) => (<li key={chip} className="inline-flex items-center gap-1 rounded-full border border-[#533827]/10 bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#533827]/75"><Check aria-hidden="true" className="h-3 w-3 text-[#4D6840]" />{chip}</li>))}</ul>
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
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Como funciona</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">Simples de Começar.</h2>
          <p className="mt-3 text-sm text-[#533827]/75">Sem cartão de crédito. Sem precisar baixar aplicativo.</p>
        </div>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="relative rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-6">
              <span className="absolute -top-4 left-6 flex h-8 min-w-8 items-center justify-center rounded-full bg-[#533827] px-2 font-heading text-sm font-bold text-[#FAF7F2]">{index + 1}</span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#934620] shadow-xs"><Icon aria-hidden="true" className="h-5 w-5" /></span>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#533827]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#533827]/75">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function LandingDemo() {
  return (
    <section id="demonstracao" className="scroll-mt-20 bg-[#FAF7F2]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Demonstração do produto</p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">Veja como a proteção aparece na prática.</h2>
            <p className="mt-3 text-base leading-relaxed text-[#533827]/80">A Identidade Digital Pet reúne foto, contatos e QR Code. Quem encontra o pet acessa uma página pública com instruções claras. A localização só é compartilhada com consentimento, e o tutor recebe o aviso no Clube.</p>
            <ul className="mt-5 space-y-3 text-sm text-[#533827]/80">
              <li className="flex gap-2"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C86432]" />Página pública mostra só os dados que você autorizou.</li>
              <li className="flex gap-2"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C86432]" />O botão de localização pede permissão antes de enviar.</li>
              <li className="flex gap-2"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C86432]" />Nenhuma coordenada aparece publicamente.</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-[#533827]/10 bg-white p-5 shadow-artesanal">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#934620]">Exemplo ilustrativo</p>
            <div className="mt-4 space-y-3">
              <div className="rounded-2xl border border-[#C86432]/25 bg-[#F8ECE3] p-4">
                <p className="font-heading text-sm font-bold text-[#773719]">Modo pet perdido ativo (exemplo)</p>
                <p className="mt-1 text-sm text-[#533827]/80">Se você encontrou este pet, use os contatos abaixo. Você pode compartilhar sua localização atual para avisar o tutor.</p>
              </div>
              <div className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-4">
                <p className="font-heading text-sm font-bold text-[#533827]">Compartilhar localização</p>
                <p className="mt-1 text-sm text-[#533827]/75">A localização só é enviada se você autorizar no navegador. Não pedimos nome, telefone ou e-mail.</p>
                <div className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#C86432] px-4 text-sm font-bold text-white">Compartilhar minha localização</div>
              </div>
              <p className="text-[11px] text-[#533827]/60">Demonstração visual. Não usa localização real, dados reais nem envia notificações.</p>
            </div>
          </div>
        </div>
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
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Para quem ?</p>
            <h2 id="para-quem-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">Para quem cuida do pet como Família.</h2>
            <p className="mt-3 text-base leading-relaxed text-[#533827]/80">O Clube Nó Pet foi feito para organizar o essencial e facilitar o contato quando alguém encontra seu pet.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-1">
            {audience.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4 rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-artesanal">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8C9A76]/20 text-[#4D6840]"><Icon aria-hidden="true" className="h-5 w-5" /></span>
                <div><h3 className="font-heading text-base font-bold text-[#533827]">{title}</h3><p className="mt-1 text-sm leading-relaxed text-[#533827]/75">{text}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
