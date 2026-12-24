"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Menu, Search, X, LogOut, PawPrint } from "lucide-react";
import { notify } from "@/lib/toast";
import { requestJson } from "./shared";
import { canAdmin, type AdminRole, type AdminPermission } from "@/lib/admin-permissions";
import { AdminRoleContext } from "./AdminAccess";

const routePermissions: Record<string,AdminPermission> = {
  "/admin":"overview.read", "/admin/analytics":"metrics.read", "/admin/usuarios":"users.read", "/admin/pets":"pets.read", "/admin/assinaturas":"billing.read",
  "/admin/planos":"plans.read", "/admin/financeiro":"finance.read", "/admin/tags":"tags.read", "/admin/produtos":"products.read", "/admin/notificacoes":"communication.write", "/admin/emails":"communication.write",
  "/admin/parceiros":"partners.read", "/admin/beneficios":"benefits.read", "/admin/afiliados":"affiliates.read", "/admin/campanhas":"affiliates.read",
  "/admin/documentos":"legal.read", "/admin/integracoes":"integrations.read", "/admin/monitoramento":"monitoring.read", "/admin/auditoria":"audit.read",
};

const groups = [
  { label: "Principal", links: [["/admin", "Visão geral"], ["/admin/analytics", "Analytics"]] },
  {
    label: "Gestão",
    links: [
      ["/admin/usuarios", "Usuários"],
      ["/admin/pets", "Pets"],
      ["/admin/tags", "Tags"],
      ["/admin/produtos", "Produtos"],
      ["/admin/assinaturas", "Assinaturas"],
      ["/admin/planos", "Planos e permissões"],
      ["/admin/financeiro", "Financeiro"],
      ["/admin/parceiros", "Parceiros"],
      ["/admin/beneficios", "Benefícios"],
      ["/admin/afiliados", "Afiliados"],
      ["/admin/campanhas", "Campanhas"],
    ],
  },
  {
    label: "Comunicação",
    links: [
      ["/admin/notificacoes", "Notificações"],
      ["/admin/emails", "E-mails"],
    ],
  },
  {
    label: "Configurações",
    links: [
      ["/admin/documentos", "Documentos legais e oferta"],
      ["/admin/integracoes", "Integrações"],
      ["/admin/monitoramento", "Monitoramento e backups"],
      ["/admin/auditoria", "Auditoria"],
      ["/admin/seguranca", "Segurança"],
    ],
  },
];
export default function AdminShell({ email, role, children }: { email: string; role: AdminRole; children: ReactNode }) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try { return JSON.parse(window.localStorage.getItem("admin-menu-collapsed") || "{}") as Record<string, boolean>; } catch { return {}; }
  });
  const [badges, setBadges] = useState<{ commissionsPending: number; subscriptionsPastDue: number }>({ commissionsPending: 0, subscriptionsPastDue: 0 });

  useEffect(() => {
    let active = true;
    fetch("/api/admin/nav-badges", { cache: "no-store" })
      .then(async (response) => { if (response.ok && active) setBadges(await response.json()); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const allLinks = groups.flatMap((group) => group.links);
  const activeHref = [...allLinks]
    .filter(([href]) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b[0].length - a[0].length)[0]?.[0];
  const title = allLinks.find(([href]) => href === activeHref)?.[1] || "Administração";
  const badgeFor = (href: string) =>
    href === "/admin/afiliados" ? badges.commissionsPending : href === "/admin/assinaturas" ? badges.subscriptionsPastDue : 0;

  function toggleGroup(label: string) {
    setCollapsed((current) => {
      const next = { ...current, [label]: !current[label] };
      try { window.localStorage.setItem("admin-menu-collapsed", JSON.stringify(next)); } catch { /* armazenamento indisponível */ }
      return next;
    });
  }
  function closeMenu() {
    drawer.current?.close();
    setOpen(false);
  }
  function navigation() {
    const query = menuQuery.trim().toLowerCase();
    const visibleGroups = groups
      .map((group) => ({
        ...group,
        links: group.links.filter(([href, label]) =>
          (!routePermissions[href] || canAdmin(role, routePermissions[href])) &&
          (!query || label.toLowerCase().includes(query)),
        ),
      }))
      .filter((group) => group.links.length);
    return (
      <nav aria-label="Módulos administrativos" className="space-y-5">
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#533827]/50" />
          <input
            type="search"
            value={menuQuery}
            onChange={(event) => setMenuQuery(event.target.value)}
            placeholder="Buscar no menu…"
            aria-label="Buscar no menu administrativo"
            className="min-h-11 w-full rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        {visibleGroups.map((group) => {
          const isCollapsed = !query && Boolean(collapsed[group.label]);
          return (
            <div key={group.label}>
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroup(group.label)}
                className="mb-1 flex w-full items-center justify-between rounded-lg px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#533827]/65 hover:bg-[#FAF7F2]"
              >
                {group.label}
                <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
              </button>
              {!isCollapsed && (
                <ul className="space-y-1">
                  {group.links.map(([href, label]) => {
                    const badge = badgeFor(href);
                    const isActive = href === activeHref;
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          prefetch={false}
                          aria-current={isActive ? "page" : undefined}
                          onClick={closeMenu}
                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${isActive ? "bg-[#934620] text-white" : "hover:bg-[#F8ECE3]"}`}
                        >
                          <span>{label}</span>
                          {badge > 0 && (
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${isActive ? "bg-white/25 text-white" : "bg-[#F8ECE3] text-[#934620]"}`} aria-label={`${badge} pendente(s)`}>
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
        {visibleGroups.length === 0 && <p className="px-3 text-sm text-[#533827]/70">Nenhum item encontrado.</p>}
      </nav>
    );
  }
  async function signOut() {
    setBusy(true);
    try {
      await requestJson("/api/admin/session", { method: "DELETE" });
      window.location.assign("/admin");
    } catch {
      notify.error("Não foi possível sair do painel.");
      setBusy(false);
    }
  }
  return (
    <AdminRoleContext.Provider value={role}><div className="min-h-dvh bg-[#FAF7F2] text-[#533827]">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3"
      >
        Ir para o conteúdo
      </a>
      <aside className="fixed inset-y-0 left-0 hidden w-64 overflow-y-auto border-r border-[#533827]/10 bg-white p-4 lg:block">
        <Link href="/admin" className="mb-7 flex items-center gap-2 px-3 py-2 font-heading text-xl font-bold">
          <PawPrint aria-hidden className="h-6 w-6 text-[#934620]" />
          Clube Nó Pet
        </Link>
        {navigation()}
      </aside>
      <dialog
        id="admin-drawer"
        ref={drawer}
        aria-label="Menu administrativo"
        onClose={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const items = event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
          const first = items[0];
          const last = items[items.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-80 max-w-[90vw] overflow-y-auto bg-white p-4 text-[#533827] backdrop:bg-black/40"
      >
        <div className="mb-5 flex items-center justify-between">
          <p className="font-heading text-xl font-bold">Clube Nó Pet</p>
          <button type="button" onClick={closeMenu} className="club-icon-button" aria-label="Fechar menu">
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        {navigation()}
      </dialog>
      <div className="min-w-0 lg:pl-64">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#533827]/10 bg-white px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="club-icon-button lg:hidden"
              aria-label="Abrir menu"
              aria-controls="admin-drawer"
              aria-expanded={open}
              onClick={() => {
                drawer.current?.showModal();
                setOpen(true);
              }}
            >
              <Menu aria-hidden className="h-5 w-5" />
            </button>
            <nav aria-label="Caminho da página" className="text-sm">
              <Link href="/admin" className="underline">
                Administração
              </Link>
              <span aria-hidden> / </span>
              <span aria-current="page">{title}</span>
            </nav>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <div className="min-w-0">
              <p className="max-w-64 break-all text-xs">{email}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#533827]/60">{role}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void signOut()}
              className="club-button club-button-secondary"
            >
              <LogOut aria-hidden className="h-4 w-4" />
              Sair
            </button>
          </div>
        </header>
        <main id="admin-content" tabIndex={-1} className="mx-auto min-w-0 max-w-7xl space-y-5 p-4 sm:p-6">
          <h1 className="font-heading text-2xl font-bold sm:text-3xl">{title}</h1>
          {children}
        </main>
      </div>
    </div></AdminRoleContext.Provider>
  );
}
