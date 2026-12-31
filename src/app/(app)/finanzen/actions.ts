"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { schema, withUser } from "@/db";
import { requireOrgUser } from "@/lib/auth";
import { parseAmount } from "@/lib/finance";

const f = schema.financeEntries;
const fields = ["kind", "title", "amount", "date", "actionId", "paidBy", "reimbursed", "note"] as const;

export type FinanceFormState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<(typeof fields)[number], string> };

const entrySchema = z
  .object({
    kind: z.enum(["einnahme", "ausgabe"]),
    title: z.string().trim().min(2, "Bitte angeben, wofür (mind. 2 Zeichen).").max(160),
    amount: z.string().transform((v, ctx) => {
      const cents = parseAmount(v);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: "Bitte einen Betrag angeben, z. B. 12,50." });
        return z.NEVER;
      }
      return cents;
    }),
    date: z.iso.date("Bitte ein Datum angeben."),
    actionId: z.union([z.literal("").transform(() => null), z.uuid()]),
    paidBy: z.string().max(100).transform((v) => v || null),
    reimbursed: z.string().transform((v) => v === "on"),
    note: z.string().trim().max(2000, "Höchstens 2000 Zeichen.").transform((v) => v || null),
  })
  .transform(({ amount, ...d }) => {
    // Nur Ausgaben können ausgelegt sein, nur Ausgelegtes kann erstattet sein
    const paidBy = d.kind === "ausgabe" ? d.paidBy : null;
    return { ...d, amountCents: amount, paidBy, reimbursed: paidBy !== null && d.reimbursed };
  });

function refresh() {
  revalidatePath("/finanzen", "layout");
  revalidatePath("/aktionen", "layout");
  revalidatePath("/sonstiges", "layout");
}

/** Zurück zur Aktion, wenn von dort aus gebucht wurde, sonst in den Bereich „Finanzen“ */
function backHref(formData: FormData) {
  const from = z.uuid().safeParse(formData.get("from"));
  return from.success ? `/aktionen/${from.data}?tab=finanzen` : "/finanzen?ansicht=buchungen";
}

export async function saveFinanceEntry(_prev: FinanceFormState, formData: FormData): Promise<FinanceFormState> {
  const user = await requireOrgUser();
  const values = Object.fromEntries(fields.map((k) => [k, String(formData.get(k) ?? "")])) as Record<(typeof fields)[number], string>;
  const rawId = String(formData.get("id") ?? "");
  const id = rawId ? z.uuid().parse(rawId) : null;
  const parsed = entrySchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors, values };
  }
  try {
    // Rechte prüft die RLS-Policy: ohne Berechtigung wird keine Zeile geändert
    const [row] = await withUser(user.id, (tx) =>
      id
        ? tx.update(f).set(parsed.data).where(and(eq(f.id, id), eq(f.orgId, user.org.id))).returning({ id: f.id })
        : tx.insert(f).values({ ...parsed.data, orgId: user.org.id }).returning({ id: f.id }),
    );
    if (!row) return { error: "Buchung nicht gefunden oder keine Berechtigung.", values };
  } catch (e) {
    // Fremdschlüssel: Aktion oder Person gibt es (in dieser Organisation) nicht mehr
    if ((e as { cause?: { code?: string } }).cause?.code === "23503") return { error: "Aktion oder Person nicht gefunden. Bitte neu auswählen.", values };
    console.error("[finanzen:save]", e);
    return { error: "Speichern fehlgeschlagen.", values };
  }
  refresh();
  redirect(backHref(formData));
}

export async function setReimbursed(formData: FormData) {
  const user = await requireOrgUser();
  const id = z.uuid().parse(formData.get("id"));
  await withUser(user.id, (tx) =>
    tx.update(f).set({ reimbursed: formData.get("reimbursed") === "true" }).where(and(eq(f.id, id), eq(f.orgId, user.org.id), eq(f.kind, "ausgabe"))),
  );
  refresh();
}

export async function deleteFinanceEntry(formData: FormData) {
  const user = await requireOrgUser();
  const id = z.uuid().parse(formData.get("id"));
  await withUser(user.id, (tx) => tx.delete(f).where(and(eq(f.id, id), eq(f.orgId, user.org.id))));
  refresh();
  redirect(backHref(formData));
}
