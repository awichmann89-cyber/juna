import { ClipboardList, FolderOpen, MessagesSquare, Pencil, UserRoundCheck, Users } from "lucide-react";
import { StatusBadge } from "@/components/actions/action-bits";
import { NotesEditorLoader } from "@/components/actions/notes-editor-loader";
import { FilesTab } from "@/components/files/files-tab";
import { PlannersForm } from "@/components/planning/participation-controls";
import { BackLink } from "@/components/ui/back-link";
import { LinkButton } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InstantNav } from "@/components/ui/instant-nav";
import { pendingContentClass, tabItemClass, tabNavClass } from "@/components/ui/nav-classes";
import { formatActionDate, todayIso } from "@/lib/action-format";
import type { ActionDetail } from "@/lib/actions-data";
import type { OrgUser } from "@/lib/auth";
import { actionFiles } from "@/lib/files-data";
import { liveblocksEnabled, roomIdFor } from "@/lib/liveblocks";
import { actionTasks, getPlanning, orgMembers } from "@/lib/planning-data";
import { clientUploadAvailable, storageMode } from "@/lib/storage";
import { topicMeetings } from "@/lib/topics-data";
import { TopicMeetings } from "./topic-meetings";
import { TopicStatusButton } from "./topic-status-button";

const savedFmt = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

const tabs = [
  { key: "planung", label: "Notizen & Aufgaben", icon: ClipboardList },
  { key: "dateien", label: "Dateien", icon: FolderOpen },
] as const;

/** Detailseite eines Themas: wie eine Aktion, aber ohne Termin, Zeitplan, Teilnahme und Feedback */
export async function TopicPage({
  user,
  topic,
  tab,
  counts,
}: {
  user: OrgUser;
  topic: ActionDetail;
  tab: "planung" | "dateien";
  counts: { tasks_open: number; files: number };
}) {
  const [members, planning, meetings] = await Promise.all([orgMembers(user), getPlanning(user, topic.id), topicMeetings(user, topic.id)]);
  const people = members.filter((m) => m.status !== "deactivated").map((m) => ({ id: m.id, name: m.name }));
  const label = (m: (typeof meetings)[number]) => ({ id: m.id, label: `${m.title} · ${formatActionDate({ date: m.date }, "short")}` });
  const badge = { planung: counts.tasks_open, dateien: counts.files };

  let content: React.ReactNode;
  if (tab === "dateien") {
    const mode = storageMode();
    content = (
      <FilesTab
        user={user}
        actionId={topic.id}
        files={await actionFiles(user, topic.id)}
        mode={mode === "blob" ? (clientUploadAvailable() ? "client" : "server") : mode === "local" ? "server" : "none"}
      />
    );
  } else {
    const live = liveblocksEnabled();
    content = (
      <Card>
        <CardContent className="pt-4">
          <NotesEditorLoader
            key={topic.id}
            actionId={topic.id}
            live={live}
            roomId={live ? roomIdFor(user.org.id, "aktion", topic.id) : undefined}
            placeholder="Worum geht es? Tippe „/“ für Blöcke, „/Aufgabe“ für eine Aufgabe"
            tasks={{ actionId: topic.id, hasDate: false, today: todayIso(), members: people, tasks: await actionTasks(user, topic.id, null) }}
            initialBlocks={topic.notes}
            initialVersion={topic.notesVersion}
            lastSavedLabel={
              topic.notesUpdatedAt
                ? `Zuletzt bearbeitet ${savedFmt.format(topic.notesUpdatedAt)}${topic.notesUpdatedByName ? ` von ${topic.notesUpdatedByName}` : ""}`
                : undefined
            }
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <BackLink href="/aktionen?ansicht=themen">Themen</BackLink>
      <header className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
            <MessagesSquare className="size-4" aria-hidden /> Thema
          </div>
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-extrabold tracking-tight md:text-3xl">
            {topic.title} <StatusBadge status={topic.status} kind="thema" />
          </h1>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <TopicStatusButton id={topic.id} status={topic.status} />
          <LinkButton href={`/aktionen/${topic.id}/bearbeiten`} variant="secondary" size="sm">
            <Pencil className="size-4" aria-hidden /> Bearbeiten
          </LinkButton>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <InstantNav
            label="Bereiche des Themas"
            active={tab}
            className={tabNavClass}
            itemClassName={tabItemClass}
            items={tabs.map((t) => ({
              key: t.key,
              href: t.key === "planung" ? `/aktionen/${topic.id}` : `/aktionen/${topic.id}?tab=${t.key}`,
              content: (
                <>
                  <t.icon className="size-4" aria-hidden /> {t.label}
                  {badge[t.key] ? <span className="rounded-full bg-surface-2 px-1.5 text-xs font-bold text-muted">{badge[t.key]}</span> : null}
                </>
              ),
            }))}
          />
          <div className={pendingContentClass}>{content}</div>
        </div>
        <aside className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-5 text-primary" aria-hidden /> Leiterrunde
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TopicMeetings
                actionId={topic.id}
                planned={meetings.filter((m) => m.onAgenda).map(label)}
                available={meetings.filter((m) => !m.onAgenda).map(label)}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserRoundCheck className="size-5 text-primary" aria-hidden /> Verantwortlich
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PlannersForm actionId={topic.id} members={people} selected={planning.planners} topic />
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
