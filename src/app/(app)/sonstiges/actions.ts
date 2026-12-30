"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, max, min } from "drizzle-orm";
import { z } from "zod";
import { schema, withUser, type Tx } from "@/db";
import { requireOrgUser } from "@/lib/auth";
import { moveCard, topicStatusOrder, type TopicStatus } from "@/lib/topics";

const a = schema.actions;

export type TopicFormState = { error?: string; fieldErrors?: Record<string, string>; values?: { title: string; status: string } };

const topicSchema = z.object({
  title: z.string().trim().min(2, "Bitte einen Titel angeben (mind. 2 Zeichen).").max(160),
  status: z.enum(topicStatusOrder),
});

/** Freie Position in der Zielspalte: unten anfügen, Erledigtes nach oben */
async function freePosition(tx: Tx, orgId: string, status: TopicStatus) {
  const [row] = await tx
    .select({ first: min(a.boardPosition), last: max(a.boardPosition) })
    .from(a)
    .where(and(eq(a.orgId, orgId), eq(a.kind, "thema"), eq(a.status, status)));
  return status === "abgeschlossen" ? (row?.first ?? 0) - 1 : (row?.last ?? -1) + 1;
}

/** Status ändern; die Position ändert sich nur, wenn der Punkt die Spalte wechselt */
async function changeStatus(tx: Tx, orgId: string, id: string, data: { status: TopicStatus; title?: string }) {
  const where = and(eq(a.id, id), eq(a.orgId, orgId), eq(a.kind, "thema"));
  const [before] = await tx.select({ status: a.status }).from(a).where(where);
  if (!before) return null;
  const boardPosition = before.status === data.status ? undefined : await freePosition(tx, orgId, data.status);
  const [row] = await tx.update(a).set({ ...data, boardPosition }).where(where).returning({ id: a.id });
  return row ?? null;
}

const refresh = () => {
  revalidatePath("/sonstiges", "layout");
  revalidatePath("/leiterrunde", "layout");
};

export async function saveTopic(_prev: TopicFormState, formData: FormData): Promise<TopicFormState> {
  const user = await requireOrgUser();
  const id = String(formData.get("id") ?? "") || null;
  const values = { title: String(formData.get("title") ?? ""), status: String(formData.get("status") ?? "geplant") };
  const parsed = topicSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors, values };
  }
  const topicId = id ? z.uuid().parse(id) : null;
  const row = await withUser(user.id, async (tx) => {
    if (topicId) return changeStatus(tx, user.org.id, topicId, parsed.data);
    const boardPosition = await freePosition(tx, user.org.id, parsed.data.status);
    const [created] = await tx
      .insert(a)
      .values({ ...parsed.data, boardPosition, kind: "thema", orgId: user.org.id })
      .returning({ id: a.id });
    return created ?? null;
  });
  if (!row) return { error: "Punkt nicht gefunden.", values };
  refresh();
  redirect(`/sonstiges/${row.id}`);
}

export async function setTopicStatus(formData: FormData) {
  const user = await requireOrgUser();
  const id = z.uuid().parse(formData.get("id"));
  const status = z.enum(topicStatusOrder).parse(formData.get("status"));
  await withUser(user.id, (tx) => changeStatus(tx, user.org.id, id, { status }));
  refresh();
}

const moveSchema = z.object({ id: z.uuid(), status: z.enum(topicStatusOrder), beforeId: z.uuid().nullable() });

/** Karte auf dem Board verschieben: vor `beforeId` oder ans Ende der Spalte */
export async function moveTopic(input: z.infer<typeof moveSchema>) {
  const user = await requireOrgUser();
  const move = moveSchema.parse(input);
  await withUser(user.id, async (tx) => {
    const cards = await tx
      .select({ id: a.id, status: a.status, boardPosition: a.boardPosition })
      .from(a)
      .where(and(eq(a.orgId, user.org.id), eq(a.kind, "thema")))
      .orderBy(asc(a.boardPosition), asc(a.createdAt));
    const before = new Map(cards.map((c) => [c.id, c]));
    if (!before.has(move.id)) throw new Error("not-found");
    // Zielspalte durchnummerieren, nur geänderte Karten schreiben
    const column = moveCard(cards as (Omit<(typeof cards)[number], "status"> & { status: TopicStatus })[], move).filter((c) => c.status === move.status);
    for (const [boardPosition, card] of column.entries()) {
      const old = before.get(card.id)!;
      if (old.boardPosition === boardPosition && old.status === move.status) continue;
      await tx.update(a).set({ boardPosition, status: move.status }).where(eq(a.id, card.id));
    }
  });
  refresh();
}
