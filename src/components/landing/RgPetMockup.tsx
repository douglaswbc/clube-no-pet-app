import { Bell, MapPin, PawPrint, ShieldCheck, Syringe } from "lucide-react";

const qrSize = 9;

function isCorner(row: number, col: number) {
  return (row < 3 && col < 3) || (row < 3 && col > qrSize - 4) || (row > qrSize - 4 && col < 3);
}

function isFinderCenter(row: number, col: number) {
  return (
    (row === 1 && col === 1) ||
    (row === 1 && col === qrSize - 2) ||
    (row === qrSize - 2 && col === 1)
  );
}

function QrPattern() {
  const cells: { row: number; col: number }[] = [];

  for (let row = 0; row < qrSize; row += 1) {
    for (let col = 0; col < qrSize; col += 1) {
      const corner = isCorner(row, col);
      const filled = corner
        ? !isFinderCenter(row, col)
        : (row * 3 + col * 5 + row * col) % 7 < 4;

      if (filled) cells.push({ row, col });
    }
  }

  return (
    <svg viewBox={`0 0 ${qrSize} ${qrSize}`} className="h-20 w-20" aria-hidden="true">
      <rect width={qrSize} height={qrSize} rx="0.6" fill="#fff" />
      {cells.map(({ row, col }) => (
        <rect key={`${row}-${col}`} x={col + 0.08} y={row + 0.08} width="0.84" height="0.84" rx="0.12" fill="#533827" />
      ))}
    </svg>
  );
}

export default function RgPetMockup() {
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden="true">
      <div className="absolute -left-8 top-10 h-40 w-40 rounded-full bg-[#DF8A58]/20 blur-2xl" />
      <div className="absolute -right-6 bottom-6 h-44 w-44 rounded-full bg-[#8C9A76]/25 blur-2xl" />
      <div className="absolute inset-0 -rotate-6 rounded-[2.5rem] border border-dashed border-[#C86432]/25" />

      <div className="relative rotate-[-1.2deg] rounded-[28px] border border-[#533827]/10 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#533827]/15 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#533827] text-[#FAF7F2]">
              <PawPrint className="h-4 w-4" />
            </span>
            <div>
              <p className="font-heading text-[11px] font-bold uppercase tracking-[0.14em] text-[#C86432]">
                RG Oficial Pet
              </p>
              <p className="text-[10px] font-semibold text-[#533827]/60">Clube Nó Pet</p>
            </div>
          </div>
          <span className="rounded-full bg-[#8C9A76]/20 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-[#4D6840]">
            Ativo
          </span>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] text-[#C86432]">
            <PawPrint className="h-8 w-8" />
          </div>
          <div className="min-w-0">
            <p className="font-heading text-2xl font-bold leading-none text-[#533827]">Thor</p>
            <p className="mt-1 text-[11px] font-semibold text-[#533827]/70">Golden Retriever · 4 anos</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#533827]/60">
              <MapPin className="h-3 w-3" /> São Paulo, SP
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#FAF7F2] p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-wide text-[#533827]/50">Tutor</p>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#533827]">Marina Alves</p>
          </div>
          <div className="rounded-xl bg-[#FAF7F2] p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-wide text-[#533827]/50">Vacinas</p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#4D6840]">
              <Syringe className="h-3 w-3" /> Em dia
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#533827]/10 bg-[#FAF7F2]/70 p-2.5">
          <QrPattern />
          <div>
            <p className="font-heading text-[11px] font-bold text-[#533827]">Encontrou este pet?</p>
            <p className="mt-0.5 text-[10px] leading-snug text-[#533827]/70">
              Escaneie o QR Code para ver os contatos e avisar o tutor.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#533827] px-3 py-2 text-[#FAF7F2]">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-[#DF8A58]" /> Dados protegidos
          </span>
          <span className="text-[9px] font-semibold text-[#FAF7F2]/70">clube · nó · pet</span>
        </div>
      </div>

      <div className="absolute -right-3 -top-5 w-44 rounded-2xl border border-[#533827]/10 bg-white p-3 shadow-card">
        <div className="flex items-start gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8C9A76]/20 text-[#4D6840]">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-bold text-[#533827]">Lembrete enviado</p>
            <p className="mt-0.5 text-[9px] leading-snug text-[#533827]/70">Vacina V10 de Thor em 3 dias.</p>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 -left-2 rounded-full border border-[#533827]/10 bg-white px-3 py-2 shadow-card">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#4D6840]">
          <ShieldCheck className="h-3.5 w-3.5" /> Rotina em dia
        </span>
      </div>
    </div>
  );
}
