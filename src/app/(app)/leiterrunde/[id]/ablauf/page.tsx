import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  MapPin,
  MessageSquareHeart,
  NotebookPen,
  Users,
} from "lucide-react";
import { agendaItemAction } from "@/app/(app)/leiterrunde/actions";
import { SeriesDot, StatusBadge } from "@/components/actions/action-bits";
import { NotesEditorLoader } from "@/components/actions/notes-editor-loader";
import { TopicStatusButton } from "@/components/topics/topic-status-button";
import { agendaBadge, agendaItemDate, agendaItemLabel } from "@/components/meetings/agenda-list";
import { AutoRefresh } from "@/components/meetings/auto-refresh";
import { BackLink } from "@/components/ui/back-link";
import { PageSkeleton } from "@/components/page-skeleton";
import { FeedbackTab } from "@/components/planning/feedback-tab";
import { ScheduleTab } from "@/components/planning/schedule-tab";
import { TeamTab } from "@/components/planning/team-tab";
import { LinkButton } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InstantNav } from "@/components/ui/instant-nav";
import { pendingContentClass, tabItemClass, tabNavClass } from "@/components/ui/nav-classes";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { formatActionDate, formatActionTime, todayIso } from "@/lib/action-format";
import { getAction } from "@/lib/actions-data";
import { requireOrgUser } from "@/lib/auth";
import { liveblocksEnabled, roomIdFor } from "@/lib/liveblocks";
import { getMeeting, meetingAgenda } from "@/lib/meetings-data";
import { actionFeedback, actionTasks, getPlanning, orgMembers, planningCounts } from "@/lib/planning-data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ablauf" };

const areas = [
  { key: "zeitplan", label: "Zeitplan", icon: CalendarClock },
  { key: "team", label: "Team", icon: Users },
  { key: "planung", label: "Planung", icon: ClipboardList },
  { key: "feedback", label: "Feedback", icon: MessageSquareHeart },
] as const;
type AreaKey = (typeof areas)[number]["key"];

async function Walkthrough({
  params,
  searchParams,
}: {
  params: PageProps<"/leiterrunde/[id]/ablauf">["params"];
  searchParams: PageProps<"/leiterrunde/[id]/ablauf">["searchParams"];
}) {
  const user = await requireOrgUser();
  const { id } = await params;
  const sp = await searchParams;
  const meeting = await getMeeting(user, id);
  if (!meeting) notFound();
  const live = liveblocksEnabled();
  const agenda = await meetingAgenda(user, meeting.id);
  const base = `/leiterrunde/${meeting.id}`;

  if (agenda.length === 0) {
    return (
      <>
        <BackLink href={base}>{meeting.title}</BackLink>
        <EmptyState icon={<ClipboardList className="size-6" />} title="Die Agenda ist leer">
          Füge zuerst Punkte zur Agenda hinzu.
        </EmptyState>
      </>
    );
  }

  const requested = Number(sp.punkt);
  const index = Number.isInteger(requested) && requested >= 1 && requested <= agenda.length ? requested - 1 : Math.max(0, agenda.findIndex((a) => !a.done));
  const item = agenda[index]!;
  const href = (punkt: number, bereich?: string) => `${base}/ablauf?punkt=${punkt}${bereich ? `&bereich=${bereich}` : ""}`;
  const defaultArea: AreaKey = item.kind === "feedback" ? "feedback" : "team";
  const bereich = sp.bereich === "aufgaben" || sp.bereich === "notizen" ? "planung" : sp.bereich;
  const topic = item.actionKind === "thema";
  // „Sonstiges“ hat nur Beschreibung und Aufgaben
  const area: AreaKey = topic ? "planung" : areas.some((a) => a.key === bereich) ? (bereich as AreaKey) : defaultArea;
  const isLast = index === agenda.length - 1;
  const nextHref = isLast ? base : href(index + 2);

  let content: React.ReactNode = null;
  let action = null;
  if (item.actionId) {
    action = await getAction(user, item.actionId);
  }
  if (action) {
    const today = todayIso();
    if (area === "team" || area === "zeitplan") {
      const [planning, members] = await Promise.all([getPlanning(user, action.id), orgMembers(user)]);
      content =
        area === "team" ? (
          <TeamTab user={user} action={action} planning={planning} members={members} />
        ) : (
          <ScheduleTab action={action} planning={planning} members={members} />
        );
    } else if (area === "feedback") {
      content = <FeedbackTab user={user} action={action} items={await actionFeedback(user, action.id)} />;
    } else {
      const [tasks, members] = await Promise.all([actionTasks(user, action.id, action.date), orgMembers(user)]);
      content = (
        <Card>
          <CardContent className="pt-4">
            <NotesEditorLoader
              key={`a-${action.id}`}
              actionId={action.id}
              live={live}
              roomId={live ? roomIdFor(user.org.id, "aktion", action.id) : undefined}
              placeholder="Ablauf, Material, Ideen … „/Aufgabe“ für eine Aufgabe"
              initialBlocks={action.notes}
              initialVersion={action.notesVersion}
              tasks={{
                actionId: action.id,
                hasDate: Boolean(action.date),
                today,
                members: members.filter((m) => m.status !== "deactivated").map((m) => ({ id: m.id, name: m.name })),
                tasks,
              }}
            />
          </CardContent>
        </Card>
      );
    }
  }
  const counts = action ? await planningCounts(user, action.id) : null;
  const badge: Partial<Record<AreaKey, number>> = counts
    ? { feedback: counts.feedback, team: counts.dabei, planung: counts.tasks_open, zeitplan: counts.slots }
    : {};

  return (
    <>
      {meeting.status === "laufend" && <AutoRefresh />}
      <BackLink href={base}>{meeting.title}</BackLink>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Agenda-Navigation: Desktop als Liste, mobil als horizontale Leiste */}
        <div className="peer min-w-0">
          <div className="mb-2 flex items-center justify-between text-sm font-bold uppercase tracking-wide text-muted lg:px-1">
            <span>Agenda</span>
            <span>
              {index + 1}/{agenda.length}
            </span>
          </div>
          <InstantNav
            label="Agenda"
            current="step"
            scroll
            active={item.id}
            className="-mx-4 flex gap-1 overflow-x-auto scrollbar-none px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
            itemClassName="group/step flex max-w-56 shrink-0 items-center gap-2 rounded-xl border border-transparent px-2.5 py-2 text-sm transition-colors hover:bg-surface-2 aria-[current]:border-primary aria-[current]:bg-primary-soft aria-[current]:font-bold aria-[current]:text-primary lg:max-w-none"
            items={agenda.map((a, i) => ({
              key: a.id,
              href: href(i + 1),
              content: (
                <>
                  <span
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                      a.done ? "bg-success text-white" : "bg-surface-2 text-muted",
                    )}
                  >
                    {a.done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : i + 1}
                  </span>
                  <span className={cn("truncate", a.done && "text-muted line-through group-aria-[current]/step:text-primary group-aria-[current]/step:no-underline")}>
                    {agendaItemLabel(a)}
                  </span>
                </>
              ),
            }))}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-5 transition-opacity duration-150 peer-has-data-pending:opacity-50">
          <header>
            <div className="mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-muted">
              <span>
                Punkt {index + 1} von {agenda.length}
              </span>
              <Badge tone={item.kind === "feedback" ? "warning" : item.kind === "planung" ? "primary" : "neutral"}>{agendaBadge(item)}</Badge>
              {item.done && <Badge tone="success">Erledigt</Badge>}
            </div>
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-extrabold tracking-tight md:text-3xl">
              {item.actionId && !topic && <SeriesDot color={item.seriesColor} className="size-3" />}
              {agendaItemLabel(item)}
              {action && <StatusBadge status={action.status} kind={action.kind} />}
            </h1>
            {action && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
                {!topic && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarClock className="size-4" aria-hidden /> {formatActionDate(action)}
                    {action.date && `, ${formatActionTime(action)}`}
                  </span>
                )}
                {action.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4" aria-hidden /> {action.location}
                  </span>
                )}
                <Link href={topic ? `/sonstiges/${action.id}` : `/aktionen/${action.id}`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                  {topic ? "Punkt öffnen" : "Aktion öffnen"} <ExternalLink className="size-3.5" aria-hidden />
                </Link>
                {topic && <TopicStatusButton id={action.id} status={action.status} />}
              </div>
            )}
            {!item.actionId && <p className="mt-1 text-muted">Freier Agendapunkt – Ergebnisse direkt ins Protokoll schreiben.</p>}
            {item.actionId && !action && <p className="mt-1 text-muted">{agendaItemDate(item)}</p>}
          </header>

          {action && (
            <div>
              {!topic && <InstantNav
                label="Bereiche"
                active={area}
                className={tabNavClass}
                itemClassName={tabItemClass}
                items={areas.map((a) => ({
                  key: a.key,
                  href: href(index + 1, a.key),
                  content: (
                    <>
                      <a.icon className="size-4" aria-hidden /> {a.label}
                      {badge[a.key] ? <span className="rounded-full bg-surface-2 px-1.5 text-xs font-bold text-muted">{badge[a.key]}</span> : null}
                    </>
                  ),
                }))}
              />}
              <div className={pendingContentClass}>{content}</div>
            </div>
          )}

          <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-10 flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface/95 p-2 shadow-sm backdrop-blur lg:bottom-4">
            {index > 0 ? (
              <LinkButton href={href(index)} variant="ghost" size="sm">
                <ChevronLeft className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Zurück</span>
              </LinkButton>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {!isLast && (
                <LinkButton href={nextHref} variant="secondary" size="sm">
                  <span className="sm:hidden">Später</span>
                  <span className="hidden sm:inline">Überspringen</span>
                </LinkButton>
              )}
              <form action={agendaItemAction}>
                <input type="hidden" name="meetingId" value={meeting.id} />
                <input type="hidden" name="itemId" value={item.id} />
                <input type="hidden" name="next" value={nextHref} />
                <SubmitButton name="op" value="done" size="sm">
                  <Check className="size-4" aria-hidden /> {isLast ? "Erledigt & zur Übersicht" : "Erledigt & weiter"}
                  {!isLast && <ChevronRight className="size-4" aria-hidden />}
                </SubmitButton>
              </form>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <NotebookPen className="size-5" aria-hidden /> Protokoll
              </CardTitle>
            </CardHeader>
            <CardContent>
              <NotesEditorLoader
                key={meeting.id}
                meetingId={meeting.id}
                live={live}
                roomId={live ? roomIdFor(user.org.id, "treffen", meeting.id) : undefined}
                placeholder="Beschlüsse, Termine, Wer macht was …"
                initialBlocks={meeting.notes as unknown[] | null}
                initialVersion={meeting.notesVersion}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function WalkthroughPage(props: PageProps<"/leiterrunde/[id]/ablauf">) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <Walkthrough params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
