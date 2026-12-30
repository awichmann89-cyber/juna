"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { ArrowLeftRight, ListChecks, UserRound, Users } from "lucide-react";
import { moveTopic } from "@/app/(app)/sonstiges/actions";
import { formatActionDate } from "@/lib/action-format";
import { moveCard, topicStatusLabels, topicStatusOrder, type TopicStatus } from "@/lib/topics";
import type { TopicListItem } from "@/lib/topics-data";
import { cn } from "@/lib/utils";

type Move = { id: string; status: TopicStatus; beforeId: string | null };

const dot: Record<TopicStatus, string> = {
  geplant: "bg-primary",
  in_planung: "bg-warning",
  idee: "bg-muted",
  abgeschlossen: "bg-success",
};

/** Kanban-Board: Karten ziehen (Maus) oder über das Pfeil-Menü verschieben (Touch, Tastatur) */
export function TopicBoard({ topics }: { topics: TopicListItem[] }) {
  const [shown, applyMove] = useOptimistic(topics, (cur, m: Move) => moveCard(cur, m));
  const [, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<{ status: TopicStatus; beforeId: string | null } | null>(null);
  const [error, setError] = useState(false);

  const move = (m: Move) => {
    if (m.id === m.beforeId) return;
    setError(false);
    startTransition(async () => {
      applyMove(m);
      try {
        await moveTopic(m);
      } catch {
        setError(true);
      }
    });
  };
  const reset = () => {
    setDragging(null);
    setTarget(null);
  };

  /** Karte, vor der eingefügt wird: die erste, deren Mitte unter dem Zeiger liegt */
  const beforeIdAt = (column: HTMLElement, y: number) => {
    for (const el of column.querySelectorAll<HTMLElement>("[data-card]")) {
      const r = el.getBoundingClientRect();
      if (y < r.top + r.height / 2) return el.dataset.card!;
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-sm text-danger">
          Verschieben fehlgeschlagen. Bitte noch einmal versuchen.
        </p>
      )}
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-3 md:-mx-8 md:scroll-px-8 md:px-8 xl:mx-0 xl:grid xl:snap-none xl:grid-cols-4 xl:overflow-visible xl:px-0">
        {topicStatusOrder.map((status) => {
          const cards = shown.filter((t) => t.status === status);
          const over = dragging !== null && target?.status === status;
          return (
            <section
              key={status}
              aria-label={topicStatusLabels[status]}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                const beforeId = beforeIdAt(e.currentTarget, e.clientY);
                if (target?.status !== status || target.beforeId !== beforeId) setTarget({ status, beforeId });
              }}
              onDrop={(e) => {
                if (!dragging) return;
                e.preventDefault();
                move({ id: dragging, status, beforeId: beforeIdAt(e.currentTarget, e.clientY) });
                reset();
              }}
              className={cn(
                "w-[82%] shrink-0 snap-start rounded-2xl border border-transparent bg-surface-2/70 p-2 transition-colors sm:w-72 xl:w-auto",
                over && "border-primary bg-primary-soft/50",
              )}
            >
              <h2 className="flex items-center gap-2 px-2 pt-1 pb-2 text-sm font-bold">
                <span aria-hidden className={cn("size-2.5 rounded-full", dot[status])} />
                {topicStatusLabels[status]}
                <span className="ml-auto text-muted">{cards.length}</span>
              </h2>
              <ul className="flex min-h-24 flex-col gap-2">
                {cards.map((t) => (
                  <li
                    key={t.id}
                    data-card={t.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", t.title);
                      setDragging(t.id);
                    }}
                    onDragEnd={reset}
                    className={cn(
                      "relative rounded-xl border border-border bg-surface p-3 shadow-xs transition-shadow hover:shadow-md xl:cursor-grab",
                      dragging === t.id && "opacity-40",
                      over && target?.beforeId === t.id && dragging !== t.id && "before:absolute before:inset-x-1 before:-top-1.5 before:h-0.5 before:rounded-full before:bg-primary",
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <Link
                        href={`/sonstiges/${t.id}`}
                        draggable={false}
                        className={cn("min-w-0 flex-1 font-bold wrap-break-word after:absolute after:inset-0 after:rounded-xl", status === "abgeschlossen" && "text-muted")}
                      >
                        {t.title}
                      </Link>
                      <span className="relative z-10 -mt-1.5 -mr-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-muted focus-within:ring-2 focus-within:ring-ring hover:bg-surface-2 hover:text-fg">
                        <ArrowLeftRight className="size-4" aria-hidden />
                        <select
                          aria-label={`„${t.title}“ verschieben`}
                          title="Verschieben"
                          value={status}
                          onChange={(e) => move({ id: t.id, status: e.target.value as TopicStatus, beforeId: null })}
                          className="absolute inset-0 cursor-pointer appearance-none opacity-0"
                        >
                          {topicStatusOrder.map((s) => (
                            <option key={s} value={s}>
                              {topicStatusLabels[s]}
                            </option>
                          ))}
                        </select>
                      </span>
                    </div>
                    {t.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted">{t.excerpt}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted">
                      {t.tasks > 0 && (
                        <span className={cn("inline-flex items-center gap-1", t.tasksDone === t.tasks && "text-success")} title="Erledigte Aufgaben">
                          <ListChecks className="size-3.5 shrink-0" aria-hidden /> {t.tasksDone}/{t.tasks}
                          <span className="sr-only">Aufgaben erledigt</span>
                        </span>
                      )}
                      {t.nextMeeting && (
                        <span className="inline-flex items-center gap-1" title="Auf der Agenda der Leiterrunde">
                          <Users className="size-3.5 shrink-0" aria-hidden /> {formatActionDate({ date: t.nextMeeting }, "short")}
                        </span>
                      )}
                      {t.planners && (
                        <span className="inline-flex min-w-0 items-center gap-1" title="Verantwortlich">
                          <UserRound className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{t.planners}</span>
                        </span>
                      )}
                    </div>
                  </li>
                ))}
                {cards.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted">Keine Punkte</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
