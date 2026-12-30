import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, ChevronRight, Plus, Search } from "lucide-react";
import { PageSkeleton } from "@/components/page-skeleton";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireOrgUser } from "@/lib/auth";
import { excerpt } from "@/lib/wiki";
import { listWikiPages } from "@/lib/wiki-data";

export const metadata: Metadata = { title: "Wiki" };

async function Pages({ searchParams }: { searchParams: PageProps<"/wiki">["searchParams"] }) {
  const user = await requireOrgUser();
  const sp = await searchParams;
  const query = typeof sp.suche === "string" ? sp.suche.trim().slice(0, 100) : "";
  const pages = await listWikiPages(user, query || undefined);
  const groups = new Map<string, typeof pages>();
  for (const p of pages) {
    const key = p.category ?? "Ohne Kategorie";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }

  return (
    <div className="flex flex-col gap-6">
      {(pages.length > 0 || query) && (
        <Form action="/wiki" className="flex max-w-xl gap-2" role="search">
          <Input key={query} type="search" name="suche" defaultValue={query} maxLength={100} placeholder="Wiki durchsuchen" aria-label="Wiki durchsuchen" />
          <SubmitButton variant="secondary" aria-label="Suchen" className="shrink-0">
            <Search className="size-4" aria-hidden />
          </SubmitButton>
        </Form>
      )}
      {query && (
        <p className="text-sm text-muted">
          {pages.length} Treffer für „{query}“ ·{" "}
          <Link href="/wiki" className="font-semibold text-primary hover:underline">
            Alle Seiten
          </Link>
        </p>
      )}
      {pages.length === 0 && !query && (
        <EmptyState icon={<BookOpen className="size-6" />} title="Noch keine Seiten">
          Haltet hier fest, was dauerhaft gilt: Ansprechpersonen, Schlüssel, Abläufe, Checklisten.
        </EmptyState>
      )}
      {[...groups.entries()].map(([category, items]) => (
        <section key={category}>
          <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-muted">{category}</h2>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-border">
              {items.map((p) => (
                <li key={p.id}>
                  <Link href={`/wiki/${p.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 active:bg-surface-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{p.title}</div>
                      <div className="mt-0.5 line-clamp-2 text-sm text-muted">{p.text ? excerpt(p.text, query) : "Noch leer"}</div>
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
  );
}

export default function WikiPage(props: PageProps<"/wiki">) {
  return (
    <>
      <PageHeader
        title="Wiki"
        description="Dauerhaftes Wissen eurer Leiterrunde – alle können mitschreiben."
        actions={
          <LinkButton href="/wiki/neu">
            <Plus className="size-4" aria-hidden /> Neue Seite
          </LinkButton>
        }
      />
      <Suspense fallback={<PageSkeleton header={false} variant="list" />}>
        <Pages searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
