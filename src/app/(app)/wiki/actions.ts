"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { SaveNotesResult } from "@/app/(app)/aktionen/actions";
import { schema, withUser } from "@/db";
import { requireOrgAdmin, requireOrgUser } from "@/lib/auth";
import { deleteLiveRoom } from "@/lib/liveblocks";
import { blocksToText, MAX_NOTES_BYTES, sanitizeBlocks } from "@/lib/notes-text";

const w = schema.wikiPages;

export type WikiFormState = { error?: string; fieldErrors?: Record<string, string>; values?: { title: string; category: string } };

const pageSchema = z.object({
  title: z.string().trim().min(2, "Bitte einen Titel angeben (mind. 2 Zeichen).").max(160),
  category: z.string().trim().max(60, "Höchstens 60 Zeichen."),
});

export async function saveWikiPage(_prev: WikiFormState, formData: FormData): Promise<WikiFormState> {
  const user = await requireOrgUser();
  const id = String(formData.get("id") ?? "") || null;
  const values = { title: String(formData.get("title") ?? ""), category: String(formData.get("category") ?? "") };
  const parsed = pageSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors, values };
  }
  const data = { title: parsed.data.title, category: parsed.data.category || null };
  const pageId = id ? z.uuid().parse(id) : null;
  const [row] = await withUser(user.id, (tx) =>
    pageId
      ? tx.update(w).set(data).where(and(eq(w.id, pageId), eq(w.orgId, user.org.id))).returning({ id: w.id })
      : tx.insert(w).values({ ...data, orgId: user.org.id }).returning({ id: w.id }),
  );
  if (!row) return { error: "Seite nicht gefunden.", values };
  revalidatePath("/wiki", "layout");
  redirect(`/wiki/${row.id}`);
}

export async function deleteWikiPage(formData: FormData) {
  const user = await requireOrgAdmin();
  const id = z.uuid().parse(formData.get("id"));
  await withUser(user.id, (tx) => tx.delete(w).where(and(eq(w.id, id), eq(w.orgId, user.org.id))));
  await deleteLiveRoom(user.org.id, "wiki", id);
  revalidatePath("/wiki", "layout");
  redirect("/wiki");
}

/** Autosave einer Wiki-Seite (gleiches Verfahren wie Aktionsnotizen) */
export async function saveWikiNotes(pageId: string, blocks: unknown, expectedVersion: number): Promise<SaveNotesResult> {
  const user = await requireOrgUser();
  const live = expectedVersion === -1;
  if (!z.uuid().safeParse(pageId).success || !Number.isInteger(expectedVersion)) {
    return { ok: false, reason: "invalid", message: "Ungültige Anfrage." };
  }
  let clean;
  try {
    clean = sanitizeBlocks(blocks);
  } catch {
    return { ok: false, reason: "invalid", message: "Die Seite konnte nicht gelesen werden." };
  }
  if (Buffer.byteLength(JSON.stringify(clean)) > MAX_NOTES_BYTES) {
    return { ok: false, reason: "too-large", message: "Die Seite ist zu groß. Bitte auf mehrere Seiten aufteilen." };
  }
  const [row] = await withUser(user.id, (tx) =>
    tx
      .update(w)
      .set({
        notes: clean,
        notesText: blocksToText(clean),
        notesVersion: live ? sql`${w.notesVersion} + 1` : expectedVersion + 1,
        notesUpdatedAt: new Date(),
        notesUpdatedBy: user.id,
      })
      .where(and(eq(w.id, pageId), eq(w.orgId, user.org.id), live ? undefined : eq(w.notesVersion, expectedVersion)))
      .returning({ version: w.notesVersion, savedAt: w.notesUpdatedAt }),
  );
  if (!row) {
    return { ok: false, reason: "conflict", message: "Jemand anderes hat die Seite inzwischen geändert. Lade sie neu." };
  }
  return { ok: true, version: row.version, savedAt: row.savedAt!.toISOString() };
}
