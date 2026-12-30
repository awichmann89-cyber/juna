import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { WikiForm } from "@/components/wiki/wiki-form";
import { requireOrgUser } from "@/lib/auth";
import { wikiCategories } from "@/lib/wiki-data";

export const metadata: Metadata = { title: "Neue Wiki-Seite" };

async function NewPage() {
  const user = await requireOrgUser();
  return <WikiForm categories={await wikiCategories(user)} cancelHref="/wiki" />;
}

export default function NewWikiPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Neue Wiki-Seite" />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={2} />}>
            <NewPage />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
