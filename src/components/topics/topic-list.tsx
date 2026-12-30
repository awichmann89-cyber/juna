import Link from "next/link";
import { ChevronDown, ListChecks, MessagesSquare, Plus, UserRound, Users } from "lucide-react";
import { StatusBadge } from "@/components/actions/action-bits";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { formatActionDate } from "@/lib/action-format";
import type { TopicListItem } from "@/lib/topics-data";

function TopicRow({ topic }: { topic: TopicListItem }) {
  return (
    <li>
      <Link href={`/aktionen/${topic.id}`} className="flex items-center gap-4 rounded-2xl p-3 transition-colors hover:bg-surface-2 active:bg-surface-2">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
          <MessagesSquare className="size-5" aria-hidden />
        </span>
        <div className="@container min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2 @sm:items-center @sm:justify-start">
            <span className="line-clamp-2 min-w-0 font-bold">{topic.title}</span>
            <StatusBadge status={topic.status} kind="thema" />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="inline-flex min-w-0 items-center gap-1">
              <UserRound className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{topic.planners ?? "niemand verantwortlich"}</span>
            </span>
            {topic.openTasks > 0 && (
              <span className="inline-flex items-center gap-1">
                <ListChecks className="size-3.5 shrink-0" aria-hidden /> {topic.openTasks} {topic.openTasks === 1 ? "Aufgabe" : "Aufgaben"}
              </span>
            )}
            {topic.nextMeeting && (
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5 shrink-0" aria-hidden /> Leiterrunde {formatActionDate({ date: topic.nextMeeting }, "short")}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}

export function TopicList({ topics }: { topics: TopicListItem[] }) {
  const open = topics.filter((t) => t.status === "geplant" || t.status === "in_planung");
  const parked = topics.filter((t) => t.status === "idee");
  const done = topics.filter((t) => t.status === "abgeschlossen");
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">Organisatorische Punkte ohne Termin – mit Aufgaben, Verantwortlichen und Platz auf der Agenda der Leiterrunde.</p>
        <LinkButton href="/aktionen/themen/neu" size="sm" className="shrink-0 self-start">
          <Plus className="size-4" aria-hidden /> Neues Thema
        </LinkButton>
      </div>
      {topics.length === 0 ? (
        <EmptyState icon={<MessagesSquare className="size-6" />} title="Noch keine Themen">
          Zum Beispiel „Schlüsselliste aktualisieren“ oder „Neue Gruppenkasse einführen“.
        </EmptyState>
      ) : (
        <div className="-mx-3 flex flex-col gap-5">
          {open.length > 0 ? (
            <ul>{open.map((t) => <TopicRow key={t.id} topic={t} />)}</ul>
          ) : (
            <p className="px-3 text-sm text-muted">Keine offenen Themen.</p>
          )}
          {[
            { label: "Zurückgestellt", items: parked },
            { label: "Erledigt", items: done },
          ].map(
            (g) =>
              g.items.length > 0 && (
                <details key={g.label} className="group/topics">
                  <summary className="flex cursor-pointer list-none items-center gap-1 px-3 py-1 text-sm font-bold uppercase tracking-wide text-muted [&::-webkit-details-marker]:hidden">
                    {g.label} ({g.items.length})
                    <ChevronDown className="size-4 transition-transform group-open/topics:rotate-180" aria-hidden />
                  </summary>
                  <ul>{g.items.map((t) => <TopicRow key={t.id} topic={t} />)}</ul>
                </details>
              ),
          )}
        </div>
      )}
    </div>
  );
}
