import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { deleteAction } from "@/app/(app)/aktionen/actions";
import { TopicForm } from "@/components/topics/topic-form";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { getAction } from "@/lib/actions-data";
import { requireOrgUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Punkt bearbeiten" };

async function EditTopic({ params }: { params: PageProps<"/sonstiges/[id]/bearbeiten">["params"] }) {
  const user = await requireOrgUser();
  const { id } = await params;
  const topic = await getAction(user, id);
  if (topic?.kind !== "thema") notFound();
  return (
    <>
      <TopicForm id={topic.id} title={topic.title} status={topic.status} cancelHref={`/sonstiges/${topic.id}`} />
      {user.role === "admin" && (
        <form action={deleteAction} className="mt-8 border-t border-border pt-5">
          <input type="hidden" name="id" value={topic.id} />
          <ConfirmSubmit
            confirm={`„${topic.title}“ mit Beschreibung, Aufgaben und Dateien endgültig löschen? Buchungen bleiben unter „Finanzen“ erhalten.`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-danger hover:underline"
          >
            <Trash2 className="size-4" aria-hidden /> Punkt löschen
          </ConfirmSubmit>
        </form>
      )}
    </>
  );
}

export default function EditTopicPage(props: PageProps<"/sonstiges/[id]/bearbeiten">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Punkt bearbeiten" />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={2} />}>
            <EditTopic params={props.params} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
