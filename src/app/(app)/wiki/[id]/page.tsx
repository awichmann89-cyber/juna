import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Pencil } from "lucide-react";
import { NotesEditorLoader } from "@/components/actions/notes-editor-loader";
import { PageSkeleton } from "@/components/page-skeleton";
import { BackLink } from "@/components/ui/back-link";
import { LinkButton } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireOrgUser } from "@/lib/auth";
import { liveblocksEnabled, roomIdFor } from "@/lib/liveblocks";
import { getWikiPage } from "@/lib/wiki-data";

export const metadata: Metadata = { title: "Wiki" };

const savedFmt = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

async function WikiDetail({ params }: { params: PageProps<"/wiki/[id]">["params"] }) {
  const user = await requireOrgUser();
  const { id } = await params;
  const page = await getWikiPage(user, id);
  if (!page) notFound();
  const live = liveblocksEnabled();
  return (
    <div className="mx-auto max-w-4xl">
      <BackLink href="/wiki">Wiki</BackLink>
      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {page.category && <div className="mb-1 text-sm font-semibold text-muted">{page.category}</div>}
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{page.title}</h1>
        </div>
        <LinkButton href={`/wiki/${page.id}/bearbeiten`} variant="secondary" size="sm" className="shrink-0 self-start">
          <Pencil className="size-4" aria-hidden /> Titel & Kategorie
        </LinkButton>
      </header>
      <Card>
        <CardContent className="pt-4">
          <NotesEditorLoader
            key={page.id}
            wikiPageId={page.id}
            live={live}
            roomId={live ? roomIdFor(user.org.id, "wiki", page.id) : undefined}
            placeholder="Schreib los … Tippe „/“ für Überschriften, Listen und Tabellen"
            initialBlocks={page.notes}
            initialVersion={page.notesVersion}
            lastSavedLabel={
              page.notesUpdatedAt
                ? `Zuletzt bearbeitet ${savedFmt.format(page.notesUpdatedAt)}${page.notesUpdatedByName ? ` von ${page.notesUpdatedByName}` : ""}`
                : undefined
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function WikiDetailPage(props: PageProps<"/wiki/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <WikiDetail params={props.params} />
    </Suspense>
  );
}
