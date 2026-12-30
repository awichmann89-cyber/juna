"use client";

import { useOptimistic } from "react";
import { Check, Clock3, X } from "lucide-react";
import { setAttendance } from "@/app/(app)/leiterrunde/actions";
import type { AttendanceStatus } from "@/db/schema";
import { cn } from "@/lib/utils";
import { attendanceTone } from "./attendance-tone";

const icons = { anwesend: Check, entschuldigt: Clock3, fehlt: X } as const;

/** Anwesenheit einer Person setzen – die Auswahl springt sofort um */
export function AttendanceButtons({
  meetingId,
  member,
  status: saved,
  labels,
}: {
  meetingId: string;
  member: { id: string; name: string };
  status: AttendanceStatus | null;
  labels: Record<AttendanceStatus, string>;
}) {
  const [status, setStatus] = useOptimistic(saved);
  return (
    <form
      action={async (fd) => {
        setStatus((String(fd.get("status") ?? "") || null) as AttendanceStatus | null);
        await setAttendance(fd);
      }}
      className="flex shrink-0 gap-1"
    >
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="userId" value={member.id} />
      {(Object.keys(icons) as AttendanceStatus[]).map((s) => {
        const Icon = icons[s];
        const on = status === s;
        return (
          <button
            key={s}
            type="submit"
            name="status"
            value={on ? "" : s}
            aria-pressed={on}
            title={labels[s]}
            aria-label={`${member.name}: ${labels[s]}`}
            className={cn(
              "grid size-9 place-items-center rounded-lg border transition-colors sm:size-8",
              on ? attendanceTone[s] : "border-border text-muted hover:bg-surface-2",
            )}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        );
      })}
    </form>
  );
}
