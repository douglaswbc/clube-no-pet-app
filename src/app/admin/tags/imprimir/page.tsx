import { getAdminSession } from "@/lib/admin-auth";
import { getLegalSettings } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { resolveSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Imprimir tags | Administração", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ batchId?: string; id?: string }> }) {
  if (!(await getAdminSession("tags.read"))) return null;
  const params = await searchParams;
  const where = params.id ? { id: params.id } : params.batchId ? { batchId: params.batchId } : {};
  const tags = await prisma.tag.findMany({ where, orderBy: [{ createdAt: "desc" }], take: 200, include: { batch: { select: { name: true } } } });
  const base = resolveSiteUrl(await getLegalSettings());
  return (
    <main className="mx-auto max-w-5xl p-4">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-heading text-2xl font-bold">Impressão de tags</h1>
          <p className="text-sm text-[#533827]/75">Use esta página para imprimir QR Codes/URLs das tags. Os códigos de ativação não são exibidos aqui.</p>
        </div>
        <a className="club-button club-button-secondary" href="/admin/tags">Voltar</a>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tags.map((tag: any) => {
          const url = base + "/tag/" + tag.publicToken;
          return (
            <section key={tag.id} className="break-inside-avoid rounded-2xl border border-[#533827]/15 bg-white p-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#533827]/60">Clube Nó Pet</p>
              <img src={"/api/admin/tags/" + tag.id + "/qr"} alt={"QR Code da tag " + tag.id} className="mx-auto my-3 h-44 w-44" />
              <p className="font-mono text-[11px] break-all text-[#533827]/75">{url}</p>
              <p className="mt-2 text-xs text-[#533827]/65">Tag {tag.id.slice(-8).toUpperCase()}{tag.batch?.name ? " ? " + tag.batch.name : ""}</p>
              <p className="text-xs text-[#533827]/65">Status: {tag.status}</p>
            </section>
          );
        })}
        {tags.length === 0 && <p className="text-sm text-[#533827]/70">Nenhuma tag encontrada para impressão.</p>}
      </div>
    </main>
  );
}
