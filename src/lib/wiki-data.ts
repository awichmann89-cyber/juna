import "server-only";
import { and, asc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { schema, withUser } from "@/db";
import type { OrgUser } from "@/lib/auth";
import { likePattern } from "@/lib/wiki";

const w = schema.wikiPages;

export async function listWikiPages(user: OrgUser, query?: string) {
  const pattern = query ? likePattern(query) : undefined;
  return withUser(user.id, (tx) =>
    tx
      .select({ id: w.id, title: w.title, category: w.category, text: w.notesText })
      .from(w)
      .where(and(eq(w.orgId, user.org.id), pattern ? or(ilike(w.title, pattern), ilike(w.category, pattern), ilike(w.notesText, pattern)) : undefined))
      .orderBy(sql`lower(${w.category}) asc nulls last`, asc(sql`lower(${w.title})`)),
  );
}

export async function getWikiPage(user: OrgUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await withUser(user.id, (tx) =>
    tx
      .select({
        id: w.id,
        title: w.title,
        category: w.category,
        notes: w.notes,
        notesVersion: w.notesVersion,
        notesUpdatedAt: w.notesUpdatedAt,
        notesUpdatedByName: sql<string | null>`(select pn.display_name from public.profiles pn where pn.id = "wiki_pages"."notes_updated_by")`,
      })
      .from(w)
      .where(and(eq(w.id, id), eq(w.orgId, user.org.id))),
  );
  return row ?? null;
}

/** Vorhandene Kategorien als Vorschläge im Formular */
export async function wikiCategories(user: OrgUser) {
  const rows = await withUser(user.id, (tx) =>
    tx
      .selectDistinct({ category: w.category })
      .from(w)
      .where(and(eq(w.orgId, user.org.id), isNotNull(w.category)))
      .orderBy(asc(w.category)),
  );
  return rows.map((r) => r.category!);
}
