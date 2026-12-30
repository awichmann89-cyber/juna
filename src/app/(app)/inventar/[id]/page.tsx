import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { InventoryForm } from "@/components/inventory/inventory-form";
import { BackLink } from "@/components/ui/back-link";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { requireOrgUser } from "@/lib/auth";
import { getInventoryItem, inventorySuggestions } from "@/lib/inventory-data";
import { deleteInventoryItem } from "../actions";

export const metadata: Metadata = { title: "Gegenstand" };

async function EditItem({ params }: { params: PageProps<"/inventar/[id]">["params"] }) {
  const user = await requireOrgUser();
  const { id } = await params;
  const [item, suggestions] = await Promise.all([getInventoryItem(user, id), inventorySuggestions(user)]);
  if (!item) notFound();
  return (
    <>
      <InventoryForm item={item} {...suggestions} />
      {user.role === "admin" && (
        <form action={deleteInventoryItem} className="mt-8 border-t border-border pt-5">
          <input type="hidden" name="id" value={item.id} />
          <ConfirmSubmit
            confirm={`„${item.name}“ endgültig aus dem Inventar löschen?`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-danger hover:underline"
          >
            <Trash2 className="size-4" aria-hidden /> Gegenstand löschen
          </ConfirmSubmit>
        </form>
      )}
    </>
  );
}

export default function InventoryItemPage(props: PageProps<"/inventar/[id]">) {
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href="/inventar">Inventar</BackLink>
      <PageHeader title="Gegenstand bearbeiten" />
      <Card>
        <CardContent className="pt-5">
          <Suspense fallback={<FormSkeleton fields={5} />}>
            <EditItem params={props.params} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
