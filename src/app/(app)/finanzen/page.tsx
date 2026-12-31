import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus, Wallet } from "lucide-react";
import { Balance, EntryList, FinanceTotals } from "@/components/finance/finance-bits";
import { PageSkeleton } from "@/components/page-skeleton";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { Segmented } from "@/components/ui/segmented";
import { formatActionDate, todayIso } from "@/lib/action-format";
import { requireOrgUser } from "@/lib/auth";
import { formatCents, groupByAction, totals } from "@/lib/finance";
import { listFinanceEntries } from "@/lib/finance-data";

export const metadata: Metadata = { title: "Finanzen" };

type View = "aktionen" | "buchungen" | "auslagen";

async function Finances({ searchParams }: { searchParams: PageProps<"/finanzen">["searchParams"] }) {
  const user = await requireOrgUser();
  const sp = await searchParams;
  const all = await listFinanceEntries(user);
  if (all.length === 0) {
    return (
      <EmptyState icon={<Wallet className="size-6" />} title="Noch keine Buchungen">
        Erfasst Einnahmen und Ausgaben und ordnet sie euren Aktionen zu. So seht ihr, was jede Aktion gekostet hat.
      </EmptyState>
    );
  }
  const years = [...new Set(all.map((e) => e.date.slice(0, 4)))].sort().reverse();
  const thisYear = todayIso().slice(0, 4);
  // Ohne Auswahl: laufendes Jahr, am Jahresanfang ohne Buchungen das letzte
  const fallback = years.includes(thisYear) ? thisYear : years[0]!;
  const year = sp.jahr === "alle" || years.includes(String(sp.jahr)) ? String(sp.jahr) : fallback;
  const view: View = sp.ansicht === "buchungen" || sp.ansicht === "auslagen" ? sp.ansicht : "aktionen";
  const entries = year === "alle" ? all : all.filter((e) => e.date.startsWith(year));
  // Offene Auslagen gelten unabhängig vom Jahr
  const open = all.filter((e) => e.paidBy && !e.reimbursed);
  const href = (v: View, y: string) => {
    const q = new URLSearchParams();
    if (v !== "aktionen") q.set("ansicht", v);
    if (y !== fallback) q.set("jahr", y);
    return q.size ? `/finanzen?${q}` : "/finanzen";
  };

  return (
    <div className="flex flex-col gap-5">
      {years.length > 1 && view !== "auslagen" && (
        <Segmented active={year} items={[...years.map((y) => ({ key: y, label: y, href: href(view, y) })), { key: "alle", label: "Gesamt", href: href(view, "alle") }]} />
      )}
      {view !== "auslagen" && <FinanceTotals entries={entries} />}
      <Segmented
        active={view}
        items={[
          { key: "aktionen", label: "Nach Aktion", href: href("aktionen", year) },
          { key: "buchungen", label: "Buchungen", href: href("buchungen", year) },
          { key: "auslagen", label: open.length ? `Auslagen (${open.length})` : "Auslagen", href: href("auslagen", year) },
        ]}
      />
      {view === "buchungen" && <EntryList user={user} entries={entries} />}
      {view === "auslagen" &&
        (open.length === 0 ? (
          <p className="text-sm text-muted">Alle Auslagen sind erstattet.</p>
        ) : (
          <>
            <p className="text-sm text-muted">
              Noch zu erstatten: <strong className="text-fg">{formatCents(totals(open).expenses)}</strong>
            </p>
            <EntryList user={user} entries={open} settle />
          </>
        ))}
      {view === "aktionen" && (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {groupByAction(entries).map((g) => {
              const first = g.entries[0]!;
              const content = (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold wrap-anywhere">{first.actionTitle ?? "Allgemein"}</div>
                    <div className="mt-0.5 text-sm text-muted">
                      {first.actionDate && `${formatActionDate({ date: first.actionDate }, "short")} · `}
                      {formatCents(g.income)} ein · {formatCents(g.expenses)} aus
                    </div>
                  </div>
                  <Balance cents={g.balance} className="shrink-0 font-extrabold" />
                </>
              );
              return (
                <li key={g.actionId ?? "allgemein"}>
                  {g.actionId ? (
                    <Link
                      href={`/${first.actionKind === "thema" ? "sonstiges" : "aktionen"}/${g.actionId}?tab=finanzen`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
                    >
                      {content}
                      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 py-3 pr-12 pl-4">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function FinancePage(props: PageProps<"/finanzen">) {
  return (
    <>
      <PageHeader
        title="Finanzen"
        description="Einnahmen und Ausgaben eurer Aktionen."
        actions={
          <LinkButton href="/finanzen/neu">
            <Plus className="size-4" aria-hidden /> Neue Buchung
          </LinkButton>
        }
      />
      <Suspense fallback={<PageSkeleton header={false} variant="list" />}>
        <Finances searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
