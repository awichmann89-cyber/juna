import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, HandHelping, MapPin, Package, Plus, Search } from "lucide-react";
import { PageSkeleton } from "@/components/page-skeleton";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { Segmented } from "@/components/ui/segmented";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireOrgUser } from "@/lib/auth";
import { conditionLabels } from "@/lib/inventory";
import { listInventory, type InventoryView } from "@/lib/inventory-data";

export const metadata: Metadata = { title: "Inventar" };

const views: { key: InventoryView; label: string }[] = [
  { key: "alle", label: "Alle" },
  { key: "ausgeliehen", label: "Ausgeliehen" },
  { key: "reparatur", label: "Defekt & Reparatur" },
];

function href(view: InventoryView, query: string) {
  const q = new URLSearchParams();
  if (view !== "alle") q.set("ansicht", view);
  if (query) q.set("suche", query);
  return q.size ? `/inventar?${q}` : "/inventar";
}

async function Items({ searchParams }: { searchParams: PageProps<"/inventar">["searchParams"] }) {
  const user = await requireOrgUser();
  const sp = await searchParams;
  const query = typeof sp.suche === "string" ? sp.suche.trim().slice(0, 100) : "";
  const view = views.find((v) => v.key === sp.ansicht)?.key ?? "alle";
  const items = await listInventory(user, { view, query: query || undefined });
  if (items.length === 0 && view === "alle" && !query) {
    return (
      <EmptyState icon={<Package className="size-6" />} title="Noch nichts im Inventar">
        Tragt ein, was euch gehört und wo es liegt: Zelte, Spiele, Technik, Küchenkram.
      </EmptyState>
    );
  }
  const groups = new Map<string, typeof items>();
  for (const it of items) {
    const key = it.category ?? "Ohne Kategorie";
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }

  return (
    <>
      <div className="peer mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented active={view} items={views.map((v) => ({ ...v, href: href(v.key, query) }))} />
        <Form action="/inventar" className="flex gap-2 lg:w-96" role="search">
          {view !== "alle" && <input type="hidden" name="ansicht" value={view} />}
          <Input key={query} type="search" name="suche" defaultValue={query} maxLength={100} placeholder="Inventar durchsuchen" aria-label="Inventar durchsuchen" />
          <SubmitButton variant="secondary" aria-label="Suchen" className="shrink-0">
            <Search className="size-4" aria-hidden />
          </SubmitButton>
        </Form>
      </div>
      <div className="flex flex-col gap-6 transition-opacity duration-150 peer-has-data-pending:opacity-50">
        {query && (
          <p className="text-sm text-muted">
            {items.length} Treffer für „{query}“ ·{" "}
            <Link href={href(view, "")} className="font-semibold text-primary hover:underline">
              Suche aufheben
            </Link>
          </p>
        )}
        {items.length === 0 && !query && (
          <p className="text-sm text-muted">{view === "ausgeliehen" ? "Gerade ist nichts ausgeliehen." : "Alles in Ordnung."}</p>
        )}
        {[...groups.entries()].map(([category, list]) => (
          <section key={category}>
            <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-muted">{category}</h2>
            <Card className="overflow-hidden">
              <ul className="divide-y divide-border">
                {list.map((it) => (
                  <li key={it.id}>
                    <Link href={`/inventar/${it.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 active:bg-surface-2">
                      <span className="min-w-11 shrink-0 rounded-lg bg-surface-2 px-2 py-1.5 text-center font-extrabold tabular-nums">
                        {it.quantity}
                        <span className="sr-only"> Stück</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-bold wrap-anywhere">{it.name}</span>
                          {it.condition !== "gut" && <Badge tone={it.condition === "defekt" ? "danger" : "warning"}>{conditionLabels[it.condition]}</Badge>}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted">
                          {it.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3.5 shrink-0" aria-hidden /> {it.location}
                            </span>
                          )}
                          {it.lentTo && (
                            <span className="inline-flex items-center gap-1 font-semibold text-warning">
                              <HandHelping className="size-3.5 shrink-0" aria-hidden /> Ausgeliehen an {it.lentTo}
                            </span>
                          )}
                        </div>
                        {it.note && <p className="mt-0.5 line-clamp-1 text-sm text-muted">{it.note}</p>}
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))}
      </div>
    </>
  );
}

export default function InventoryPage(props: PageProps<"/inventar">) {
  return (
    <>
      <PageHeader
        title="Inventar"
        description="Was eurer Leiterrunde gehört, wo es liegt und wer es gerade hat."
        actions={
          <LinkButton href="/inventar/neu">
            <Plus className="size-4" aria-hidden /> Neuer Gegenstand
          </LinkButton>
        }
      />
      <Suspense fallback={<PageSkeleton header={false} variant="list" />}>
        <Items searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
