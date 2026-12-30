import Link from "next/link";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { SeriesDot } from "@/components/actions/action-bits";
import { Badge } from "@/components/ui/feedback";
import { formatActionDate } from "@/lib/action-format";
import { agendaKindLabels, type AgendaItem } from "@/lib/meetings-data";
import { AgendaCheckbox, AgendaOpButton } from "./agenda-controls";

export function agendaItemLabel(item: AgendaItem) {
  return item.actionTitle ?? item.title ?? "Punkt";
}

export function agendaItemDate(item: AgendaItem) {
  if (!item.actionId || item.actionKind === "thema") return null;
  return formatActionDate({ date: item.actionDate, endDate: item.actionEndDate }, "short");
}

/** Punkte aus „Sonstiges“ heißen auch auf der Agenda so */
export function agendaBadge(item: AgendaItem) {
  return item.actionKind === "thema" ? "Sonstiges" : agendaKindLabels[item.kind];
}

const kindTone = { feedback: "warning", planung: "primary", sonstiges: "neutral" } as const;

export function AgendaList({ meetingId, items, editable }: { meetingId: string; items: AgendaItem[]; editable: boolean }) {
  return (
    <ol className="flex flex-col divide-y divide-border">
      {items.map((item, i) => (
        <li key={item.id} className="group/agenda flex items-center gap-2 py-2">
          <AgendaCheckbox meetingId={meetingId} itemId={item.id} done={item.done} />
          <Link href={`/leiterrunde/${meetingId}/ablauf?punkt=${i + 1}`} className="group min-w-0 flex-1">
            <span className="flex items-center gap-1.5 font-semibold group-hover:underline group-has-data-[done=true]/agenda:text-muted group-has-data-[done=true]/agenda:line-through">
              {item.actionKind === "aktion" && <SeriesDot color={item.seriesColor} />}
              <span className="line-clamp-2">{agendaItemLabel(item)}</span>
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
              <Badge tone={kindTone[item.kind]} className="px-1.5 py-0 text-[11px]">
                {agendaBadge(item)}
              </Badge>
              {agendaItemDate(item)}
            </span>
          </Link>
          {editable && (
            <div className="flex shrink-0">
              <AgendaOpButton meetingId={meetingId} itemId={item.id} op="up" label="Nach oben" disabled={i === 0}>
                <ArrowUp className="size-4" aria-hidden />
              </AgendaOpButton>
              <AgendaOpButton meetingId={meetingId} itemId={item.id} op="down" label="Nach unten" disabled={i === items.length - 1}>
                <ArrowDown className="size-4" aria-hidden />
              </AgendaOpButton>
              <AgendaOpButton meetingId={meetingId} itemId={item.id} op="remove" label="Von der Agenda entfernen">
                <Trash2 className="size-4" aria-hidden />
              </AgendaOpButton>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
