import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryForm } from "@/components/inventory/inventory-form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { requireOrgUser } from "@/lib/auth";
import { inventorySuggestions } from "@/lib/inventory-data";

export const metadata: Metadata = { title: "Neuer Gegenstand" };

async function NewItem() {
  const user = await requireOrgUser();
  return <InventoryForm {...await inventorySuggestions(user)} />;
}

export default function NewInventoryPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Neuer Gegenstand" />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={5} />}>
            <NewItem />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
