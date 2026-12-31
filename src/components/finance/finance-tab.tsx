import { Plus, Wallet } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import type { OrgUser } from "@/lib/auth";
import { listFinanceEntries } from "@/lib/finance-data";
import { EntryList, FinanceTotals } from "./finance-bits";

/** Tab „Finanzen“ einer Aktion oder eines Punkts unter „Sonstiges“ */
export async function FinanceTab({ user, actionId }: { user: OrgUser; actionId: string }) {
  const entries = await listFinanceEntries(user, actionId);
  const add = (
    <LinkButton href={`/finanzen/neu?aktion=${actionId}`} size="sm" className="self-start">
      <Plus className="size-4" aria-hidden /> Neue Buchung
    </LinkButton>
  );
  if (entries.length === 0) {
    return (
      <EmptyState icon={<Wallet className="size-6" />} title="Noch keine Buchungen">
        <p className="mb-4">Erfasse hier, was die Aktion kostet und einbringt.</p>
        {add}
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <FinanceTotals entries={entries} />
      {add}
      <EntryList user={user} entries={entries} from={actionId} />
    </div>
  );
}
