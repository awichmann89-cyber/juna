/** „Sonstiges“ (intern „thema“/topic): organisatorische Punkte ohne Termin – reine Funktionen, nutzbar auf Server und Client. */
import type { ActionKind, ActionStatus } from "@/db/schema";
import { statusLabels, statusTone } from "@/lib/action-format";

/** Dieselben Status wie bei Aktionen mit passenden Namen; zugleich die Spalten des Boards */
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

/** Verschiebt einen Punkt in eine Spalte: vor `beforeId` oder ans Ende. Reihenfolge der Liste = Reihenfolge je Spalte. */
export function moveCard<T extends { id: string; status: TopicStatus }>(
  items: T[],
  move: { id: string; status: TopicStatus; beforeId: string | null },
): T[] {
  const card = items.find((i) => i.id === move.id);
  if (!card || move.beforeId === move.id) return items;
  const rest = items.filter((i) => i.id !== move.id);
  const at = move.beforeId ? rest.findIndex((i) => i.id === move.beforeId) : -1;
  const next = { ...card, status: move.status };
  return at < 0 ? [...rest, next] : [...rest.slice(0, at), next, ...rest.slice(at)];
}
