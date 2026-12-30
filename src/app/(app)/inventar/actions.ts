"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { schema, withUser } from "@/db";
import { requireOrgAdmin, requireOrgUser } from "@/lib/auth";
import { inventoryConditions } from "@/lib/inventory";

const i = schema.inventoryItems;
const fields = ["name", "category", "quantity", "location", "condition", "lentTo", "note"] as const;

export type InventoryFormState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<(typeof fields)[number], string> };

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Höchstens ${max} Zeichen.`)
    .transform((v) => v || null);

const itemSchema = z.object({
  name: z.string().trim().min(2, "Bitte einen Namen angeben (mind. 2 Zeichen).").max(160),
  category: text(60),
  quantity: z
    .string()
    .trim()
    .regex(/^\d{1,6}$/, "Bitte eine ganze Zahl ab 0 angeben.")
    .transform(Number)
    .refine((n) => n <= 100_000, "Höchstens 100.000."),
  location: text(200),
  condition: z.enum(inventoryConditions),
  lentTo: text(160),
  note: text(2000),
});

export async function saveInventoryItem(_prev: InventoryFormState, formData: FormData): Promise<InventoryFormState> {
  const user = await requireOrgUser();
  const values = Object.fromEntries(fields.map((f) => [f, String(formData.get(f) ?? "")])) as Record<(typeof fields)[number], string>;
  const rawId = String(formData.get("id") ?? "");
  const id = rawId ? z.uuid().parse(rawId) : null;
  const parsed = itemSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors, values };
  }
  const [row] = await withUser(user.id, (tx) =>
    id
      ? tx.update(i).set(parsed.data).where(and(eq(i.id, id), eq(i.orgId, user.org.id))).returning({ id: i.id })
      : tx.insert(i).values({ ...parsed.data, orgId: user.org.id }).returning({ id: i.id }),
  );
  if (!row) return { error: "Gegenstand nicht gefunden.", values };
  revalidatePath("/inventar", "layout");
  redirect("/inventar");
}

export async function deleteInventoryItem(formData: FormData) {
  const user = await requireOrgAdmin();
  const id = z.uuid().parse(formData.get("id"));
  await withUser(user.id, (tx) => tx.delete(i).where(and(eq(i.id, id), eq(i.orgId, user.org.id))));
  revalidatePath("/inventar", "layout");
  redirect("/inventar");
}
