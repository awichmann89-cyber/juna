import type { Metadata } from "next";
import { Suspense } from "react";
import { FinanceForm } from "@/components/finance/finance-form";
import { financeFormOptions } from "@/components/finance/form-options";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { requireOrgUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Neue Buchung" };

async function NewEntry({ searchParams }: { searchParams: PageProps<"/finanzen/neu">["searchParams"] }) {
  const user = await requireOrgUser();
  const { aktion } = await searchParams;
  const options = await financeFormOptions(user);
  const actionId = [...options.actions, ...options.topics].find((o) => o.id === aktion)?.id;
  return <FinanceForm actionId={actionId} from={actionId} {...options} />;
}

export default function NewFinanceEntryPage(props: PageProps<"/finanzen/neu">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Neue Buchung" />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={5} />}>
            <NewEntry searchParams={props.searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
