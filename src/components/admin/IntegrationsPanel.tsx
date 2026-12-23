"use client";
import Link from "next/link";
import AdminTabs from "./AdminTabs";
import { formatTime, panel } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
import IntegrationCredentialsCard from "./IntegrationCredentialsCard";
import WebPushSettingsCard from "./WebPushSettingsCard";

interface Integration {
  name: string;
  configured: boolean;
  lastActivity: string | null;
  detail: string;
  href: string;
}

interface Integrations {
  integrations: Integration[];
  events: { type: string; receivedAt: string }[];
}

const eventsTab = "Eventos de cobrança";

export default function IntegrationsPanel({ canWrite }: { canWrite: boolean }) {
  const query = useAdminQuery<Integrations>("/api/admin/integrations");
  const integrations = query.data?.integrations ?? [];

  const items = [
    ...integrations.map((integration) => ({
      id: integration.name,
      label: integration.name,
      content: (
        <div className="space-y-4">
          <section className={panel}>
            <h2 className="font-heading text-xl font-bold">{integration.name}</h2>
            <p className="mt-2 font-semibold">
              {integration.configured ? "Parâmetros configurados" : "Configuração pendente"}
            </p>
            <p className="mt-2 text-sm">{integration.detail}</p>
            <p className="mt-2 text-xs">
              Última atividade registrada:{" "}
              {integration.lastActivity ? formatTime.format(new Date(integration.lastActivity)) : "Sem registro"}
            </p>
            <Link className="mt-3 inline-block text-sm font-semibold text-[#934620] underline" href={integration.href}>
              Abrir configurações e operações
            </Link>
          </section>
          {integration.name === "Web Push / VAPID" ? (
            <WebPushSettingsCard canWrite={canWrite} />
          ) : (
            <IntegrationCredentialsCard canWrite={canWrite} group={integration.name} />
          )}
        </div>
      ),
    })),
    {
      id: eventsTab,
      label: eventsTab,
      content: (
        <section className={panel}>
          <h2 className="font-heading text-lg font-bold">Eventos recentes de cobrança</h2>
          {query.data?.events.length === 0 && <p className="mt-2 text-sm">Nenhum evento recebido.</p>}
          <ul className="mt-2 divide-y divide-[#533827]/10">
            {query.data?.events.map((event, index) => (
              <li className="break-words py-2 text-sm" key={index}>
                {event.type} · {formatTime.format(new Date(event.receivedAt))}
              </li>
            ))}
          </ul>
        </section>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <QueryStatus {...query} />
      <p className="text-sm">
        O estado de configuração indica a presença dos parâmetros necessários. A disponibilidade e a entrega dependem da
        validação com cada provedor.
      </p>
      <AdminTabs items={items} label="Integrações" />
    </div>
  );
}
