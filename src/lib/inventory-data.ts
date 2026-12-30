import "server-only";
import { and, asc, eq, ilike, isNotNull, ne, or, sql } from "drizzle-orm";
import { schema, withUser } from "@/db";
import type { OrgUser } from "@/lib/auth";
import { likePattern } from "@/lib/wiki";

const i = schema.inventoryItems;

export type InventoryView = "alle" | "ausgeliehen" | "reparatur";

export async function listInventory(user: OrgUser, opts: { view: InventoryView; query?: string }) {
  const p = opts.query ? likePattern(opts.query) : undefined;
  return withUser(user.id, (tx) =>
    tx
      .select()
      .from(i)
      .where(
        and(
          eq(i.orgId, user.org.id),
          opts.view === "ausgeliehen" ? isNotNull(i.lentTo) : undefined,
          opts.view === "reparatur" ? ne(i.condition, "gut") : undefined,
          p ? or(ilike(i.name, p), ilike(i.category, p), ilike(i.location, p), ilike(i.lentTo, p), ilike(i.note, p)) : undefined,
        ),
      )
      .orderBy(sql`lower(${i.category}) asc nulls last`, asc(sql`lower(${i.name})`)),
  );
}

export async function getInventoryItem(user: OrgUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await withUser(user.id, (tx) => tx.select().from(i).where(and(eq(i.id, id), eq(i.orgId, user.org.id))));
  return row ?? null;
}

/** Bereits verwendete Kategorien und Lagerorte als Vorschläge im Formular */
export async function inventorySuggestions(user: OrgUser) {
  const rows = await withUser(user.id, (tx) =>
    tx.selectDistinct({ category: i.category, location: i.location }).from(i).where(eq(i.orgId, user.org.id)),
  );
  const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, "de"));
  return { categories: unique(rows.map((r) => r.category)), locations: unique(rows.map((r) => r.location)) };
}
