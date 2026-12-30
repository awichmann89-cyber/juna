"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { schema, withUser } from "@/db";
import { requireOrgUser } from "@/lib/auth";
import { topicStatusOrder } from "@/lib/topics";

const a = schema.actions;

export type TopicFormState = { error?: string; fieldErrors?: Record<string, string>; values?: { title: string; status: string } };

const topicSchema = z.object({
  title: z.string().trim().min(2, "Bitte einen Titel angeben (mind. 2 Zeichen).").max(160),
  status: z.enum(topicStatusOrder),
});

const refresh = () => {
  revalidatePath("/aktionen", "layout");
  revalidatePath("/leiterrunde", "layout");
  revalidatePath("/uebersicht");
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
  const [row] = await withUser(user.id, (tx) =>
    topicId
      ? tx
          .update(a)
          .set(parsed.data)
          .where(and(eq(a.id, topicId), eq(a.orgId, user.org.id), eq(a.kind, "thema")))
          .returning({ id: a.id })
      : tx.insert(a).values({ ...parsed.data, kind: "thema", orgId: user.org.id }).returning({ id: a.id }),
  );
  if (!row) return { error: "Thema nicht gefunden.", values };
  refresh();
  redirect(`/aktionen/${row.id}`);
}

export async function setTopicStatus(formData: FormData) {
  const user = await requireOrgUser();
  const id = z.uuid().parse(formData.get("id"));
  const status = z.enum(topicStatusOrder).parse(formData.get("status"));
  await withUser(user.id, (tx) =>
    tx
      .update(a)
      .set({ status })
      .where(and(eq(a.id, id), eq(a.orgId, user.org.id), eq(a.kind, "thema"))),
  );
  refresh();
}
