import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import { FinanceForm } from "@/components/finance/finance-form";
import { financeFormOptions } from "@/components/finance/form-options";
import { BackLink } from "@/components/ui/back-link";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/ui/feedback";
import { FormSkeleton } from "@/components/ui/skeleton";
import { formatActionDate } from "@/lib/action-format";
import { requireOrgUser } from "@/lib/auth";
import { financeKindLabels, formatCents } from "@/lib/finance";
import { canEditEntry, getFinanceEntry, type FinanceEntry } from "@/lib/finance-data";
import { deleteFinanceEntry } from "../actions";

export const metadata: Metadata = { title: "Buchung" };

function ReadOnly({ entry }: { entry: FinanceEntry }) {
  const rows: [string, string | null][] = [
    ["Art", financeKindLabels[entry.kind]],
    ["Betrag", formatCents(entry.amountCents)],
    ["Wofür?", entry.title],
    ["Datum", formatActionDate({ date: entry.date })],
    ["Gehört zu", entry.actionTitle ?? "Allgemein"],
    ["Bezahlt von", entry.kind === "einnahme" ? null : entry.paidByName ? `${entry.paidByName} (${entry.reimbursed ? "erstattet" : "noch nicht erstattet"})` : "Kasse der Leiterrunde"],
    ["Notiz", entry.note],
  ];
  return (
    <>
      <dl className="flex flex-col gap-4">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt className="text-sm font-semibold text-muted">{label}</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">{value}</dd>
              </div>
            ),
        )}
      </dl>
      <p className="mt-5 border-t border-border pt-4 text-sm text-muted">Ändern können diese Buchung nur Admins und wer sie erfasst hat.</p>
    </>
  );
}

async function Entry({ params, searchParams }: PageProps<"/finanzen/[id]">) {
  const user = await requireOrgUser();
  const { id } = await params;
  const { von } = await searchParams;
  const entry = await getFinanceEntry(user, id);
  if (!entry) notFound();
  const from = entry.actionId && von === entry.actionId ? entry.actionId : undefined;
  const editable = canEditEntry(user, entry);
  return (
    <>
      <BackLink href={from ? `/aktionen/${from}?tab=finanzen` : "/finanzen"}>{from ? entry.actionTitle : "Finanzen"}</BackLink>
      <PageHeader title={editable ? "Buchung bearbeiten" : "Buchung"} />
      <Card>
        <CardContent className="pt-5">
          {editable ? (
            <>
              <FinanceForm entry={entry} from={from} {...await financeFormOptions(user, entry.paidBy)} />
              <form action={deleteFinanceEntry} className="mt-8 border-t border-border pt-5">
                <input type="hidden" name="id" value={entry.id} />
                {from && <input type="hidden" name="from" value={from} />}
                <ConfirmSubmit
                  confirm={`Buchung „${entry.title}“ über ${formatCents(entry.amountCents)} endgültig löschen?`}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-danger hover:underline"
                >
                  <Trash2 className="size-4" aria-hidden /> Buchung löschen
                </ConfirmSubmit>
              </form>
            </>
          ) : (
            <ReadOnly entry={entry} />
          )}
        </CardContent>
      </Card>
    </>
  );
}

export default function FinanceEntryPage(props: PageProps<"/finanzen/[id]">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<FormSkeleton fields={5} />}>
        <Entry {...props} />
      </Suspense>
    </div>
  );
}
