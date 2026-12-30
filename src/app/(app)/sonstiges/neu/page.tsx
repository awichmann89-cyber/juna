import type { Metadata } from "next";
import { Suspense } from "react";
import { TopicForm } from "@/components/topics/topic-form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { requireOrgUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Neuer Punkt" };

async function NewTopic() {
  await requireOrgUser();
  return <TopicForm cancelHref="/sonstiges" />;
}

export default function NewTopicPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Neuer Punkt" description="Ein organisatorischer Punkt ohne Termin." />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={2} />}>
            <NewTopic />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
