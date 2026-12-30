import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { WikiForm } from "@/components/wiki/wiki-form";
import { requireOrgUser } from "@/lib/auth";
import { getWikiPage, wikiCategories } from "@/lib/wiki-data";
import { deleteWikiPage } from "../../actions";

export const metadata: Metadata = { title: "Wiki-Seite bearbeiten" };

async function EditPage({ params }: { params: PageProps<"/wiki/[id]/bearbeiten">["params"] }) {
  const user = await requireOrgUser();
  const { id } = await params;
  const [page, categories] = await Promise.all([getWikiPage(user, id), wikiCategories(user)]);
  if (!page) notFound();
  return (
    <>
      <WikiForm id={page.id} title={page.title} category={page.category} categories={categories} cancelHref={`/wiki/${page.id}`} />
      {user.role === "admin" && (
        <form action={deleteWikiPage} className="mt-8 border-t border-border pt-5">
          <input type="hidden" name="id" value={page.id} />
          <ConfirmSubmit
            confirm={`„${page.title}“ mit dem ganzen Inhalt endgültig löschen?`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-danger hover:underline"
          >
            <Trash2 className="size-4" aria-hidden /> Seite löschen
          </ConfirmSubmit>
        </form>
      )}
    </>
  );
}

export default function EditWikiPage(props: PageProps<"/wiki/[id]/bearbeiten">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Wiki-Seite bearbeiten" />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={2} />}>
            <EditPage params={props.params} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
