/** Themen: organisatorische Punkte ohne Termin – reine Funktionen, nutzbar auf Server und Client. */
import type { ActionKind, ActionStatus } from "@/db/schema";
import { statusLabels, statusTone } from "@/lib/action-format";

/** Themen nutzen dieselben Status wie Aktionen, nur mit passenden Namen */
export const topicStatusOrder = ["geplant", "in_planung", "idee", "abgeschlossen"] as const;
export type TopicStatus = (typeof topicStatusOrder)[number];

export const topicStatusLabels: Record<TopicStatus, string> = {
  geplant: "Offen",
  in_planung: "In Arbeit",
  idee: "Zurückgestellt",
  abgeschlossen: "Erledigt",
};
const topicStatusTone = { geplant: "primary", in_planung: "warning", idee: "neutral", abgeschlossen: "success" } as const;

export function statusDisplay(status: ActionStatus, kind: ActionKind = "aktion") {
  if (kind === "thema" && status !== "durchgefuehrt") return { label: topicStatusLabels[status], tone: topicStatusTone[status] };
  return { label: statusLabels[status], tone: statusTone[status] };
}
