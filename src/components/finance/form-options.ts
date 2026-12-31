import "server-only";
import { formatActionDate, todayIso } from "@/lib/action-format";
import type { OrgUser } from "@/lib/auth";
import { financeActionOptions } from "@/lib/finance-data";
import { orgMembers } from "@/lib/planning-data";

/** Auswahllisten für das Buchungsformular; `keep` = bereits eingetragene Person, auch wenn sie deaktiviert ist */
export async function financeFormOptions(user: OrgUser, keep?: string | null) {
  const [options, members] = await Promise.all([financeActionOptions(user), orgMembers(user)]);
  const label = (o: (typeof options)[number]) => {
    if (!o.date) return o.title;
    return `${o.title} · ${formatActionDate({ date: o.date }, "short")} ${o.date.slice(0, 4)}`;
  };
  const pick = (kind: "aktion" | "thema") => options.filter((o) => o.kind === kind).map((o) => ({ id: o.id, label: label(o) }));
  return {
    today: todayIso(),
    actions: pick("aktion"),
    topics: pick("thema"),
    members: members.filter((m) => m.status !== "deactivated" || m.id === keep).map((m) => ({ id: m.id, label: m.name })),
  };
}
