import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { schema, withUser } from "@/db";
import type { OrgUser } from "@/lib/auth";

const f = schema.financeEntries;
const a = schema.actions;
const p = schema.profiles;

const fields = {
  id: f.id,
  kind: f.kind,
  title: f.title,
  amountCents: f.amountCents,
  date: f.date,
  paidBy: f.paidBy,
  paidByName: p.displayName,
  reimbursed: f.reimbursed,
  note: f.note,
  createdBy: f.createdBy,
  actionId: f.actionId,
  actionTitle: a.title,
  actionKind: a.kind,
  actionDate: a.date,
};

/** Alle Buchungen der Organisation oder einer Aktion, neueste zuerst */
export async function listFinanceEntries(user: OrgUser, actionId?: string) {
  return withUser(user.id, (tx) =>
    tx
      .select(fields)
      .from(f)
      .leftJoin(a, eq(a.id, f.actionId))
      .leftJoin(p, eq(p.id, f.paidBy))
      .where(and(eq(f.orgId, user.org.id), actionId ? eq(f.actionId, actionId) : undefined))
      .orderBy(desc(f.date), desc(f.createdAt)),
  );
}

export type FinanceEntry = Awaited<ReturnType<typeof listFinanceEntries>>[number];

export async function getFinanceEntry(user: OrgUser, id: string): Promise<FinanceEntry | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await withUser(user.id, (tx) =>
    tx
      .select(fields)
      .from(f)
      .leftJoin(a, eq(a.id, f.actionId))
      .leftJoin(p, eq(p.id, f.paidBy))
      .where(and(eq(f.id, id), eq(f.orgId, user.org.id))),
  );
  return row ?? null;
}

/** Aktionen und Punkte unter „Sonstiges“ für die Zuordnung */
export async function financeActionOptions(user: OrgUser) {
  return withUser(user.id, (tx) =>
    tx
      .select({ id: a.id, title: a.title, kind: a.kind, date: a.date })
      .from(a)
      .where(eq(a.orgId, user.org.id))
      .orderBy(sql`${a.date} desc nulls last`, asc(sql`lower(${a.title})`)),
  );
}

/** Wer die Buchung erfasst hat oder Admin ist, darf sie ändern (wie die RLS-Policy) */
export function canEditEntry(user: OrgUser, entry: { createdBy: string | null }) {
  return user.role === "admin" || entry.createdBy === user.id;
}
