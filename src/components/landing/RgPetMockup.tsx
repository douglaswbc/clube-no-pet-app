import { Bell, MapPin, PawPrint, ShieldCheck } from "lucide-react";

const qrSize = 9;
function isCorner(row: number, col: number) { return (row < 3 && col < 3) || (row < 3 && col > qrSize - 4) || (row > qrSize - 4 && col < 3); }
function isFinderCenter(row: number, col: number) { return (row === 1 && col === 1) || (row === 1 && col === qrSize - 2) || (row === qrSize - 2 && col === 1); }
function QrPattern() {
  const cells: { row: number; col: number }[] = [];
  for (let row = 0; row < qrSize; row += 1) for (let col = 0; col < qrSize; col += 1) {
    const corner = isCorner(row, col);
    const filled = corner ? !isFinderCenter(row, col) : (row * 3 + col * 5 + row * col) % 7 < 4;
    if (filled) cells.push({ row, col });
  }
  return (<svg viewBox={`0 0 ${qrSize} ${qrSize}`} className="h-20 w-20" aria-hidden="true"><rect width={qrSize} height={qrSize} rx="0.6" fill="#fff" />{cells.map(({ row, col }) => (<rect key={`${row}-${col}`} x={col + 0.08} y={row + 0.08} width="0.84" height="0.84" rx="0.12" fill="#533827" />))}</svg>);
}

export default function RgPetMockup() {
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-label="Demonstração da Identidade Digital Pet">
      <div className="absolute -left-8 top-10 h-40 w-40 rounded-full bg-[#DF8A58]/20 blur-2xl" aria-hidden="true" />
      <div className="absolute -right-6 bottom-6 h-44 w-44 rounded-full bg-[#8C9A76]/25 blur-2xl" aria-hidden="true" />
      <div className="absolute inset-0 -rotate-6 rounded-[2.5rem] border border-dashed border-[#C86432]/25" aria-hidden="true" />
      <div className="relative rotate-[-1.2deg] rounded-[28px] border border-[#533827]/10 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#533827]/15 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#533827] text-[#FAF7F2]"><PawPrint className="h-4 w-4" /></span>
            <div><p className="font-heading text-[11px] font-bold uppercase tracking-[0.14em] text-[#C86432]">Identidade Digital Pet</p><p className="text-[10px] font-semibold text-[#533827]/60">Demonstração do Clube Nó Pet</p></div>
          </div>
          <span className="rounded-full bg-amber-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-amber-800">Exemplo</span>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#C86432]/30 bg-[#F8ECE3] text-[#C86432]"><PawPrint className="h-8 w-8" /></div>
          <div className="min-w-0"><p className="font-heading text-2xl font-bold leading-none text-[#533827]">Thor</p><p className="mt-1 text-[11px] font-semibold text-[#533827]/70">Cão · SRD · Contato do tutor (exemplo)</p></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-xl bg-[#FAF7F2] p-2"><p className="font-semibold text-[#533827]/60">ID</p><p className="font-bold text-[#533827]">PET-DEMO-0001</p></div>
          <div className="rounded-xl bg-[#FAF7F2] p-2"><p className="font-semibold text-[#533827]/60">Modo perdido</p><p className="font-bold text-[#934620]">Demonstração visual</p></div>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-3">
          <QrPattern />
          <div className="text-[11px] text-[#533827]/80"><p className="font-bold text-[#533827]">QR Code demonstrativo</p><p className="mt-1">Na versão real, quem encontra o pet acessa a página pública e pode compartilhar a localização <strong>somente com consentimento</strong>.</p></div>
        </div>
        <ul className="mt-4 space-y-2 text-[11px] text-[#533827]/80">
          <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#934620]" />Alerta de localização com ação explícita</li>
          <li className="flex items-center gap-2"><Bell className="h-4 w-4 text-[#934620]" />Aviso ao tutor quando houver compartilhamento</li>
          <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#934620]" />Sem rastreamento contínuo/GPS em tempo real</li>
        </ul>
      </div>
    </div>
  );
}
