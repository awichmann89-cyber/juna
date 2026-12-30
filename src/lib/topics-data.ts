import "server-only";
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { schema, withUser } from "@/db";
import type { MeetingStatus } from "@/db/schema";
import type { OrgUser } from "@/lib/auth";
import type { TopicStatus } from "@/lib/topics";

const a = schema.actions;

export type TopicListItem = {
  id: string;
  title: string;
  status: TopicStatus;
  planners: string | null;
  openTasks: number;
  nextMeeting: string | null;
};

export async function listTopics(user: OrgUser): Promise<TopicListItem[]> {
  return withUser(user.id, (tx) =>
    tx
      .select({
        id: a.id,
        title: a.title,
        status: a.status,
        planners: sql<string | null>`(
          select string_agg(p.display_name, ', ' order by p.display_name)
          from public.action_planners ap join public.profiles p on p.id = ap.user_id
          where ap.action_id = "actions"."id")`,
        openTasks: sql<number>`(select count(*)::int from public.tasks t where t.action_id = "actions"."id" and t.status = 'offen')`,
        // Nächstes Treffen, auf dessen Agenda das Thema noch offen steht
        nextMeeting: sql<string | null>`(
          select min(m.date)::text from public.meeting_agenda ma join public.meetings m on m.id = ma.meeting_id
          where ma.action_id = "actions"."id" and not ma.done and m.status <> 'abgeschlossen')`,
      })
      .from(a)
      .where(and(eq(a.orgId, user.org.id), eq(a.kind, "thema")))
      .orderBy(desc(a.updatedAt), asc(a.title)),
  ) as Promise<TopicListItem[]>;
}

export type TopicMeeting = { id: string; title: string; date: string; status: MeetingStatus; onAgenda: boolean };

/** Treffen, auf deren Agenda das Thema steht, und noch nicht abgeschlossene, auf die es gesetzt werden kann */
export async function topicMeetings(user: OrgUser, actionId: string): Promise<TopicMeeting[]> {
  const m = schema.meetings;
  const onAgenda = sql<boolean>`exists (
    select 1 from public.meeting_agenda ma where ma.meeting_id = "meetings"."id" and ma.action_id = ${actionId})`;
  return withUser(user.id, (tx) =>
    tx
      .select({ id: m.id, title: m.title, date: m.date, status: m.status, onAgenda })
      .from(m)
      .where(and(eq(m.orgId, user.org.id), sql`(${ne(m.status, "abgeschlossen")} or ${onAgenda})`))
      .orderBy(asc(m.date), asc(m.startTime)),
  );
}
