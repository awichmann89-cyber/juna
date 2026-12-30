import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageSkeleton } from "@/components/page-skeleton";
import { TopicBoard } from "@/components/topics/topic-board";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/feedback";
import { requireOrgUser } from "@/lib/auth";
import { listTopics } from "@/lib/topics-data";

export const metadata: Metadata = { title: "Sonstiges" };

async function Board() {
  const user = await requireOrgUser();
  return <TopicBoard topics={await listTopics(user)} />;
}

export default function TopicsPage() {
  return (
    <>
      <PageHeader
        title="Sonstiges"
        description="Organisatorisches ohne Termin – vom ersten Gedanken bis erledigt."
        actions={
          <LinkButton href="/sonstiges/neu">
            <Plus className="size-4" aria-hidden /> Neuer Punkt
          </LinkButton>
        }
      />
      <Suspense fallback={<PageSkeleton header={false} />}>
        <Board />
      </Suspense>
    </>
  );
}
