"use client";

import { notify } from "@/lib/toast";
import { useRef, useState } from "react";
import { Copy, Download, QrCode } from "lucide-react";
import { formatPetId, petRecoveryPath, recoveryDialNumber } from "@/lib/pet-recovery";
import type { PetData } from "@/types/app";

interface PetRecoverySettingsProps {
  pet: PetData;
  publicUrl?: string;
  onPetSaved: (pet: PetData) => void;
}

type QrFormat = "png" | "svg";

export default function PetRecoverySettings({ pet, publicUrl, onPetSaved }: PetRecoverySettingsProps) {
  const [shareAddress, setShareAddress] = useState(pet.recoveryShareAddress);
  const [shareContact, setShareContact] = useState(pet.recoveryShareContact);
  const [shareEmergency, setShareEmergency] = useState(pet.recoveryShareEmergency);
  const [shareVaccines, setShareVaccines] = useState(pet.recoveryShareVaccines);
  const [shareNotes, setShareNotes] = useState(pet.recoveryShareNotes);
  const [saving, setSaving] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState<QrFormat>();
  const urlInput = useRef<HTMLInputElement>(null);
  const active = Boolean(pet.recoveryToken);
  const tutors = pet.tutors ?? [];
  const validPhone = tutors.length
    ? tutors.some((tutor) => tutor.shareContact && recoveryDialNumber(tutor.phone))
    : Boolean(recoveryDialNumber(pet.emergencyPhone));
  const settingsChanged =
    shareAddress !== pet.recoveryShareAddress ||
    shareContact !== pet.recoveryShareContact ||
    shareEmergency !== pet.recoveryShareEmergency ||
    shareVaccines !== pet.recoveryShareVaccines ||
    shareNotes !== pet.recoveryShareNotes;

  async function saveSettings(enabled: boolean) {
    setSaving(true);
    try {
      const response = await fetch(`/api/pets/${pet.id}/recovery`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          shareAddress: enabled && shareAddress,
          shareContact: enabled && shareContact && validPhone,
          shareEmergency: enabled && shareEmergency,
          shareVaccines: enabled && shareVaccines,
          shareNotes: enabled && shareNotes,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        notify.error(data.error || "Não foi possível salvar a configuração do QR Code.");
        return;
      }
      onPetSaved(data.pet);
      setShareAddress(data.pet.recoveryShareAddress);
      setShareContact(data.pet.recoveryShareContact);
      setShareEmergency(data.pet.recoveryShareEmergency);
      setShareVaccines(data.pet.recoveryShareVaccines);
      setShareNotes(data.pet.recoveryShareNotes);
      notify.success(enabled ? "Configuração salva. O QR Code está ativo." : "QR Code desativado. O link anterior deixou de funcionar.");
    } catch {
      notify.error("Não foi possível salvar a configuração do QR Code. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function copyUrl() {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      notify.success("Link copiado. Use-o como URL na etiqueta NFC.");
    } catch {
      urlInput.current?.focus();
      urlInput.current?.select();
      notify.info("Link selecionado. Copie-o para gravar na etiqueta NFC.");
    }
  }

  async function downloadQr(format: QrFormat) {
    if (!publicUrl) return;
    setDownloadFormat(format);
    let svgUrl: string | undefined;
    try {
      const qr = await import("qrcode");
      const options = { margin: 4, errorCorrectionLevel: "M" } as const;
      const link = document.createElement("a");
      if (format === "svg") {
        const svg = await qr.toString(publicUrl, { ...options, type: "svg" });
        svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        link.href = svgUrl;
      } else {
        link.href = await qr.toDataURL(publicUrl, { ...options, width: 1024 });
      }
      link.download = `qr-pet-${formatPetId(pet.id)}.${format}`;
      link.click();
      notify.success(`QR Code em ${format.toUpperCase()} baixado.`);
    } catch {
      notify.error("Não foi possível baixar o QR Code. Tente novamente.");
    } finally {
      if (svgUrl) {
        const url = svgUrl;
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setDownloadFormat(undefined);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4" aria-labelledby="pet-recovery-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="pet-recovery-heading" className="flex items-center gap-2 font-heading font-bold">
          <QrCode aria-hidden="true" className="h-5 w-5 text-[#934620]" />
          Identificação por QR Code
        </h2>
        {active && <span className="rounded-full bg-[#8C9A76]/20 px-2.5 py-1 text-xs font-semibold">Ativo</span>}
      </div>
      <p className="text-sm text-[#533827]/80">Quem escanear o QR Code poderá abrir a página de identificação do pet.</p>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
        <input
          type="checkbox"
          checked={shareAddress}
          disabled={saving}
          onChange={(event) => setShareAddress(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
        />
        <span>
          <span className="font-semibold">Compartilhar o endereço cadastrado</span>
          <span className="mt-1 block text-[#533827]/80">Quem tiver o link poderá ver o endereço e abri-lo no Google Maps.</span>
        </span>
      </label>
      <label className="flex min-h-11 items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
        <input
          type="checkbox"
          checked={shareContact}
          disabled={saving || (!validPhone && !shareContact)}
          onChange={(event) => setShareContact(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
        />
        <span>
          <span className="font-semibold">Compartilhar contato do tutor</span>
          <span className="mt-1 block text-[#533827]/80">
            {validPhone
              ? "Exibe seu nome e o telefone de emergência para quem tiver o link."
              : "Cadastre um telefone de emergência válido no Identidade Digital Pet para compartilhar o contato."}
          </span>
        </span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
        <input
          type="checkbox"
          checked={shareEmergency}
          disabled={saving}
          onChange={(event) => setShareEmergency(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
        />
        <span>
          <span className="font-semibold">Compartilhar ficha de emergência</span>
          <span className="mt-1 block text-[#533827]/80">Alergias, microchip, tipo sanguíneo, plano de saúde e veterinário.</span>
        </span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
        <input
          type="checkbox"
          checked={shareVaccines}
          disabled={saving}
          onChange={(event) => setShareVaccines(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
        />
        <span>
          <span className="font-semibold">Compartilhar vacinas</span>
          <span className="mt-1 block text-[#533827]/80">Mostra as vacinas registradas e as próximas datas.</span>
        </span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 text-sm">
        <input
          type="checkbox"
          checked={shareNotes}
          disabled={saving}
          onChange={(event) => setShareNotes(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#934620]"
        />
        <span>
          <span className="font-semibold">Compartilhar observações do pet</span>
          <span className="mt-1 block text-[#533827]/80">Exibe o campo de cuidados e observações do cadastro.</span>
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="club-button club-button-primary"
          disabled={saving || (active && !settingsChanged)}
          onClick={() => void saveSettings(true)}
        >
          {saving ? "Salvando…" : active ? "Salvar visibilidade" : "Ativar QR Code"}
        </button>
        {pet.recoveryToken && (
          <>
            <a className="club-button club-button-secondary" href={petRecoveryPath(pet.recoveryToken)} target="_blank" rel="noreferrer">
              Abrir página do pet
            </a>
            <button type="button" className="club-button club-button-secondary" disabled={saving} onClick={() => void saveSettings(false)}>
              Desativar QR Code
            </button>
          </>
        )}
      </div>
      {active && publicUrl && (
        <div className="space-y-2 border-t border-[#533827]/10 pt-3">
          <label htmlFor="pet-recovery-url" className="block text-sm font-semibold">Link público para gravar no NFC</label>
          <div className="flex flex-wrap gap-2">
            <input
              ref={urlInput}
              id="pet-recovery-url"
              type="url"
              readOnly
              value={publicUrl}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#533827]/20 px-3 text-sm"
            />
            <button type="button" className="club-button club-button-secondary" onClick={() => void copyUrl()}>
              <Copy aria-hidden="true" className="h-4 w-4" />
              Copiar link
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="club-button club-button-secondary" disabled={Boolean(downloadFormat)} onClick={() => void downloadQr("png")}>
              <Download aria-hidden="true" className="h-4 w-4" />
              {downloadFormat === "png" ? "Gerando PNG…" : "Baixar QR em PNG"}
            </button>
            <button type="button" className="club-button club-button-secondary" disabled={Boolean(downloadFormat)} onClick={() => void downloadQr("svg")}>
              <Download aria-hidden="true" className="h-4 w-4" />
              {downloadFormat === "svg" ? "Gerando SVG…" : "Baixar QR em SVG"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
