"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { cepPattern, formatCep, type AddressField, type PetAddress } from "@/lib/pet-address";
import type { PetFormErrors } from "@/lib/pet-form";

const addressFields = [
  { key: "addressStreet", label: "Logradouro", width: "sm:col-span-2" },
  { key: "addressNumber", label: "Número", width: "" },
  { key: "addressComplement", label: "Complemento", width: "sm:col-span-2" },
  { key: "addressNeighborhood", label: "Bairro", width: "" },
  { key: "addressCity", label: "Cidade", width: "sm:col-span-2" },
  { key: "addressState", label: "UF", width: "" },
] as const;

const lookupFields = ["addressStreet", "addressNeighborhood", "addressCity", "addressState"] as const;
const inputClass = "min-h-11 w-full rounded-xl border border-[#533827]/15 bg-[#FAF7F2]/60 px-3 py-2.5 text-sm text-[#533827]";

interface PetAddressFieldsProps {
  address: PetAddress;
  onChange: Dispatch<SetStateAction<PetAddress>>;
  errors: PetFormErrors;
  onClearError: (field: AddressField) => void;
}

export default function PetAddressFields({ address, onChange, errors, onClearError }: PetAddressFieldsProps) {
  const request = useRef<AbortController | null>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const [initiallyOpen] = useState(() => Object.values(address).some(Boolean));
  const [lookup, setLookup] = useState<{ cep: string; message: string; status: "loading" | "error" | "success" }>();
  const showErrors = Boolean(errors.cep || addressFields.some(({ key }) => errors[key]));

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (showErrors && details.current) details.current.open = true;
  }, [showErrors]);

  async function lookupAddress(cep: string) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const initialAddress = address;
    setLookup({ cep, message: "Consultando o CEP…", status: "loading" });

    try {
      const response = await fetch(`/api/cep?cep=${cep}`, { signal: controller.signal });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setLookup({ cep, message: data.error || "CEP indisponível. Preencha o endereço manualmente.", status: "error" });
        return;
      }

      onChange((current) => {
        if (current.cep !== cep) return current;
        const updated = { ...current };
        for (const field of lookupFields) {
          if (current[field] === initialAddress[field]) updated[field] = data[field];
        }
        return updated;
      });
      for (const field of lookupFields) onClearError(field);
      setLookup({ cep, message: "CEP encontrado. Confira os dados e informe o número e o complemento, se houver.", status: "success" });
    } catch {
      if (!controller.signal.aborted) {
        setLookup({ cep, message: "Erro ao consultar o CEP. Tente novamente ou preencha o endereço manualmente.", status: "error" });
      }
    }
  }

  function updateCep(value: string) {
    const cep = value.replace(/\D/g, "");
    if (cep.length > 8 || cep === address.cep) return;
    request.current?.abort();
    setLookup(undefined);
    onChange((current) => ({ ...current, cep }));
    onClearError("cep");
    if (cepPattern.test(cep)) void lookupAddress(cep);
  }

  const status = lookup?.cep === address.cep ? lookup : undefined;

  return (
    <details ref={details} open={initiallyOpen ? true : undefined} className="rounded-xl border border-[#533827]/15 px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
        Endereço onde o pet mora <span className="font-normal text-[#533827]/75">(opcional)</span>
      </summary>
      <div className="space-y-4 pb-4">
        <div>
          <label htmlFor="pet-cep" className="mb-1 block text-xs font-semibold">CEP</label>
          <input
            id="pet-cep"
            type="text"
            inputMode="numeric"
            autoComplete="section-pet postal-code"
            value={formatCep(address.cep)}
            onChange={(event) => updateCep(event.target.value)}
            aria-invalid={Boolean(errors.cep)}
            aria-describedby={errors.cep ? "pet-cep-error" : "pet-cep-hint"}
            placeholder="00000-000"
            className={`${inputClass} max-w-40`}
          />
          <p id="pet-cep-hint" className="mt-1 text-xs text-[#533827]/75">A busca começa ao completar os 8 dígitos.</p>
          {errors.cep && <p id="pet-cep-error" role="alert" className="mt-1 text-sm text-[#934620]">{errors.cep[0]}</p>}
          {status && (
            <p role="status" className={`mt-2 text-sm ${status.status === "error" ? "text-[#934620]" : ""}`}>
              {status.message}
            </p>
          )}
          {status?.status === "error" && (
            <button type="button" className="club-button club-button-secondary mt-2" onClick={() => void lookupAddress(address.cep)}>
              Consultar novamente
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {addressFields.map(({ key, label, width }) => (
            <div key={key} className={width}>
              <label htmlFor={`pet-${key}`} className="mb-1 block text-xs font-semibold">{label}</label>
              <input
                id={`pet-${key}`}
                type="text"
                value={address[key]}
                onChange={(event) => {
                  const value = key === "addressState" ? event.target.value.toUpperCase() : event.target.value;
                  onChange((current) => ({ ...current, [key]: value }));
                  onClearError(key);
                }}
                maxLength={key === "addressState" ? 2 : undefined}
                aria-invalid={Boolean(errors[key])}
                aria-describedby={errors[key] ? `pet-${key}-error` : undefined}
                className={inputClass}
              />
              {errors[key] && <p id={`pet-${key}-error`} role="alert" className="mt-1 text-sm text-[#934620]">{errors[key][0]}</p>}
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
