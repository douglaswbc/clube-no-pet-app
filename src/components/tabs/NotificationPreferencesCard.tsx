"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Bell, MessageCircle } from "lucide-react";
import { notify } from "@/lib/toast";

type Category = { key: string; label: string; description: string };
type Channel = { key: string; label: string };
type Preferences = Record<string, Record<string, boolean>>;
type WhatsAppConsent = { phone: string; optedIn: boolean };

const panel = "rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-sm";
const field = "min-h-11 w-full rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3 text-sm";

export default function NotificationPreferencesCard() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [whatsapp, setWhatsapp] = useState<WhatsAppConsent>({ phone: "", optedIn: false });
  const [whatsappLoading, setWhatsappLoading] = useState(true);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [whatsappBusy, setWhatsappBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/notification-preferences", { cache: "no-store" });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Não foi possível carregar as preferências.");
        if (!active) return;
        setCategories(data.categories ?? []);
        setChannels(data.channels ?? []);
        setPreferences(data.preferences ?? {});
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar as preferências.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    (async () => {
      try {
        const consentResponse = await fetch("/api/account/whatsapp", { cache: "no-store" });
        const consent = await consentResponse.json().catch(() => null);
        if (active && consentResponse.ok && consent) {
          setWhatsapp({ phone: consent.phone ?? "", optedIn: Boolean(consent.optedIn) });
        }
      } catch {
        // O cartão de WhatsApp mostra o formulário de consentimento mesmo se a leitura falhar.
      } finally {
        if (active) setWhatsappLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function saveWhatsApp(event: FormEvent) {
    event.preventDefault();
    if (!whatsappConsent) {
      notify.error("Confirme o consentimento para receber mensagens no WhatsApp.");
      return;
    }
    setWhatsappBusy(true);
    try {
      const response = await fetch("/api/account/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: whatsappPhone, consent: true }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível registrar o consentimento.");
      setWhatsapp({ phone: data.phone ?? "", optedIn: true });
      setWhatsappPhone("");
      setWhatsappConsent(false);
      notify.success("Consentimento de WhatsApp registrado.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível registrar o consentimento.");
    } finally {
      setWhatsappBusy(false);
    }
  }

  async function revokeWhatsApp() {
    setWhatsappBusy(true);
    try {
      const response = await fetch("/api/account/whatsapp", { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível remover o consentimento.");
      setWhatsapp({ phone: "", optedIn: false });
      notify.success("Consentimento de WhatsApp removido e telefone apagado.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível remover o consentimento.");
    } finally {
      setWhatsappBusy(false);
    }
  }

  function toggle(category: string, channel: string) {
    setPreferences((current) => {
      if (!current) return current;
      return {
        ...current,
        [category]: { ...current[category], [channel]: !current[category]?.[channel] },
      };
    });
    setDirty(true);
  }

  async function save() {
    if (!preferences) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        preferences: categories.flatMap((category) =>
          channels.map((channel) => ({
            category: category.key,
            channel: channel.key,
            enabled: Boolean(preferences[category.key]?.[channel.key]),
          }))
        ),
      };
      const response = await fetch("/api/notification-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível salvar as preferências.");
      setPreferences(data.preferences ?? preferences);
      setDirty(false);
      notify.success("Preferências de notificação salvas.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Não foi possível salvar as preferências.";
      setError(message);
      notify.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
    <section className={panel} aria-labelledby="account-notifications-heading">
      <h3 id="account-notifications-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
        <Bell aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        Notificações
      </h3>
      <p className="mt-1 text-sm text-[#533827]/80">
        Escolha o que deseja receber e por qual canal. Avisos de segurança da conta permanecem sempre ativos.
      </p>

      {loading && <p role="status" className="mt-3 text-sm">Carregando preferências…</p>}
      {error && <p role="alert" className="mt-3 text-sm text-[#934620]">{error}</p>}

      {preferences && !loading && (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65">
                  <th className="py-2 pr-3">Categoria</th>
                  {channels.map((channel) => (
                    <th key={channel.key} className="px-2 py-2 text-center">{channel.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => {
                  const locked = category.key === "security";
                  return (
                    <tr key={category.key} className="border-b border-[#533827]/5 align-top">
                      <td className="py-3 pr-3">
                        <p className="font-semibold">{category.label}{locked && <span className="ml-2 rounded-full bg-[#F3F5EE] px-2 py-0.5 text-[11px] font-semibold text-[#3F4A32]">Sempre ativo</span>}</p>
                        <p className="mt-0.5 text-xs text-[#533827]/70">{category.description}</p>
                      </td>
                      {channels.map((channel) => {
                        const checked = locked || Boolean(preferences[category.key]?.[channel.key]);
                        return (
                          <td key={channel.key} className="px-2 py-3 text-center">
                            <input
                              type="checkbox"
                              className="h-5 w-5 accent-[#934620]"
                              checked={checked}
                              disabled={locked || (channel.key === "whatsapp" && !whatsapp.optedIn)}
                              onChange={() => toggle(category.key, channel.key)}
                              aria-label={`${category.label} por ${channel.label}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-[#533827]/65">
            Os canais por assunto ficam salvos como preferência mesmo sem provedor ativo, mas só são enviados quando o provedor estiver configurado. O WhatsApp também exige o consentimento do cartão abaixo.
          </p>

          <div className="mt-4 flex items-center gap-3">
            <button type="button" className="club-button club-button-primary" disabled={!dirty || saving} onClick={() => void save()}>
              {saving ? "Salvando…" : "Salvar preferências"}
            </button>
            {!dirty && !saving && <span className="text-xs text-[#533827]/65">Tudo salvo.</span>}
          </div>
        </>
      )}
    </section>

    <section className={panel} aria-labelledby="account-whatsapp-heading">
      <h3 id="account-whatsapp-heading" className="flex items-center gap-2 font-heading text-lg font-bold">
        <MessageCircle aria-hidden="true" className="h-5 w-5 text-[#934620]" />
        WhatsApp
      </h3>
      <p className="mt-1 text-sm text-[#533827]/80">
        Canal opcional e separado das demais notificações. Só recebe mensagens quem registrar o consentimento aqui.
      </p>

      {whatsappLoading ? (
        <p role="status" className="mt-3 text-sm">Carregando seu consentimento…</p>
      ) : whatsapp.optedIn ? (
        <div className="mt-3 space-y-2 text-sm">
          <p>
            Consentimento ativo para o telefone <strong>{whatsapp.phone}</strong>.
          </p>
          <p className="text-xs text-[#533827]/70">
            O envio real depende da integração oficial configurada e dos assuntos marcados em Notificações. Você pode remover o consentimento a qualquer
            momento; o telefone será apagado.
          </p>
          <button
            type="button"
            className="club-button club-button-secondary"
            disabled={whatsappBusy}
            onClick={() => void revokeWhatsApp()}
          >
            {whatsappBusy ? "Removendo…" : "Remover consentimento e telefone"}
          </button>
        </div>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={(event) => void saveWhatsApp(event)}>
          <p className="text-xs text-[#533827]/70">
            Informe seu telefone com DDD. O WhatsApp só será usado com seu consentimento e para os assuntos
            escolhidos em Notificações. Não enviamos coordenadas nem dados desnecessários.
          </p>
          <label className="block text-sm font-semibold">
            Telefone com DDD
            <input
              className={field}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={whatsappPhone}
              onChange={(event) => setWhatsappPhone(event.target.value)}
              placeholder="(11) 99999-0000"
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[#934620]"
              checked={whatsappConsent}
              onChange={(event) => setWhatsappConsent(event.target.checked)}
            />
            <span>
              Autorizo o Clube Nó Pet a enviar mensagens no WhatsApp sobre os assuntos que escolhi. Posso
              cancelar quando quiser.
            </span>
          </label>
          <button type="submit" className="club-button club-button-primary" disabled={whatsappBusy}>
            {whatsappBusy ? "Registrando…" : "Registrar consentimento"}
          </button>
        </form>
      )}
    </section>
    </>
  );
}
