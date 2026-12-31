import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { TopicPage } from "@/components/topics/topic-page";
import { getAction } from "@/lib/actions-data";
import { requireOrgUser } from "@/lib/auth";
import { planningCounts } from "@/lib/planning-data";

export const metadata: Metadata = { title: "Sonstiges" };

async function Detail({ params, searchParams }: PageProps<"/sonstiges/[id]">) {
  const user = await requireOrgUser();
  const { id } = await params;
  const { tab } = await searchParams;
  const topic = await getAction(user, id);
  if (topic?.kind !== "thema") notFound();
  return <TopicPage user={user} topic={topic} tab={tab === "dateien" || tab === "finanzen" ? tab : "planung"} counts={await planningCounts(user, topic.id)} />;
}

export default function TopicDetailPage(props: PageProps<"/sonstiges/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <Detail {...props} />
    </Suspense>
  );
}
