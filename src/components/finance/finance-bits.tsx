import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { setReimbursed } from "@/app/(app)/finanzen/actions";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { SubmitButton } from "@/components/ui/submit-button";
import type { OrgUser } from "@/lib/auth";
import { formatCents, totals } from "@/lib/finance";
import { canEditEntry, type FinanceEntry } from "@/lib/finance-data";
import { cn } from "@/lib/utils";

export function Balance({ cents, className }: { cents: number; className?: string }) {
  return <span className={cn("whitespace-nowrap tabular-nums", cents < 0 ? "text-danger" : cents > 0 && "text-success", className)}>{formatCents(cents)}</span>;
}

/** Einnahmen, Ausgaben und Saldo nebeneinander */
export function FinanceTotals({ entries }: { entries: FinanceEntry[] }) {
  const t = totals(entries);
  return (
    <Card>
      <dl className="grid grid-cols-3 divide-x divide-border py-4 text-center">
        {[
          { label: "Einnahmen", value: formatCents(t.income) },
          { label: "Ausgaben", value: formatCents(t.expenses) },
          { label: "Saldo", value: <Balance cents={t.balance} /> },
        ].map((x) => (
          <div key={x.label} className="min-w-0 px-1.5">
            <dt className="text-xs font-semibold text-muted sm:text-sm">{x.label}</dt>
            <dd className="mt-0.5 text-[15px] font-extrabold tabular-nums wrap-anywhere sm:text-xl">{x.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** Liste von Buchungen; `from` = Aktion, auf deren Seite die Liste steht, `settle` = Knopf zum Erstatten zeigen */
export function EntryList({ user, entries, from, settle }: { user: OrgUser; entries: FinanceEntry[]; from?: string; settle?: boolean }) {
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-border">
        {entries.map((e) => (
          <li key={e.id} className="transition-colors hover:bg-surface-2">
            <Link href={`/finanzen/${e.id}${from ? `?von=${from}` : ""}`} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-bold wrap-anywhere">{e.title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                  <span className="wrap-anywhere">
                    {e.date.split("-").reverse().join(".")}
                    {!from && e.actionTitle && ` · ${e.actionTitle}`}
                  </span>
                  {e.paidByName && (
                    <Badge tone={e.reimbursed ? "neutral" : "warning"}>
                      {e.reimbursed ? "Erstattet an" : "Ausgelegt von"} {e.paidByName}
                    </Badge>
                  )}
                </div>
              </div>
              <span className={cn("shrink-0 font-extrabold tabular-nums", e.kind === "einnahme" && "text-success")}>
                <span className="sr-only">{e.kind === "einnahme" ? "Einnahme" : "Ausgabe"} </span>
                {e.kind === "einnahme" ? "+" : "-"}
                {formatCents(e.amountCents)}
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
            </Link>
            {settle && canEditEntry(user, e) && (
              <form action={setReimbursed} className="px-4 pb-3">
                <input type="hidden" name="id" value={e.id} />
                <input type="hidden" name="reimbursed" value="true" />
                <SubmitButton variant="secondary" size="sm" aria-label={`„${e.title}“ als erstattet markieren`}>
                  Als erstattet markieren
                </SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
