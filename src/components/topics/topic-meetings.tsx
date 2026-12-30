"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Plus } from "lucide-react";
import { addAgendaItem, type MeetingFormState } from "@/app/(app)/leiterrunde/actions";
import { Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

type Item = { id: string; label: string };

/** Thema auf die Agenda einer anstehenden Leiterrunde setzen */
export function TopicMeetings({ actionId, planned, available }: { actionId: string; planned: Item[]; available: Item[] }) {
  const [state, action] = useActionState<MeetingFormState, FormData>(addAgendaItem, {});
  return (
    <div className="flex flex-col gap-3">
      {planned.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm">
          {planned.map((m) => (
            <li key={m.id}>
              <Link href={`/leiterrunde/${m.id}`} className="font-semibold text-primary hover:underline">
                {m.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {available.length > 0 ? (
        <form action={action} className="flex flex-col gap-2">
          <input type="hidden" name="actionId" value={actionId} />
          <Select name="meetingId" aria-label="Leiterrunde" required>
            {available.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </Select>
          <SubmitButton variant="secondary" size="sm" className="self-start" pendingText="Plant ein …">
            <Plus className="size-4" aria-hidden /> Auf die Agenda
          </SubmitButton>
        </form>
      ) : (
        planned.length === 0 && (
          <p className="text-sm text-muted">
            Gerade ist kein Treffen geplant.{" "}
            <Link href="/leiterrunde" className="font-semibold text-primary hover:underline">
              Treffen anlegen
            </Link>
          </p>
        )
      )}
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      {state.ok && <p className="text-sm font-semibold text-success">{state.ok}</p>}
    </div>
  );
}
