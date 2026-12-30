"use client";

import { useOptimistic, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Check, LoaderCircle } from "lucide-react";
import { agendaItemAction } from "@/app/(app)/leiterrunde/actions";
import { cn } from "@/lib/utils";

const iconButton = "grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30";

function IconSubmit({ op, label, disabled, children }: { op: string; label: string; disabled?: boolean; children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="op" value={op} disabled={disabled || pending} aria-label={label} title={label} className={iconButton}>
      {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : children}
    </button>
  );
}

/** Verschieben / Entfernen eines Agendapunkts */
export function AgendaOpButton({
  meetingId,
  itemId,
  ...props
}: {
  meetingId: string;
  itemId: string;
  op: "up" | "down" | "remove";
  label: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <form action={agendaItemAction}>
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="itemId" value={itemId} />
      <IconSubmit {...props} />
    </form>
  );
}

/** Agendapunkt abhaken – springt sofort um (Titel reagiert per `group-has-data-[done=true]/agenda`) */
export function AgendaCheckbox({ meetingId, itemId, done: saved }: { meetingId: string; itemId: string; done: boolean }) {
  const [done, setDone] = useOptimistic(saved);
  const label = done ? "Als offen markieren" : "Als erledigt markieren";
  return (
    <form
      action={async (fd) => {
        setDone(fd.get("op") === "done");
        await agendaItemAction(fd);
      }}
    >
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="itemId" value={itemId} />
      <button type="submit" name="op" value={done ? "undone" : "done"} data-done={done} aria-label={label} title={label} className={iconButton}>
        <span
          className={cn(
            "grid size-5 place-items-center rounded-md border-2 transition-colors",
            done ? "border-success bg-success text-white" : "border-border",
          )}
        >
          {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
        </span>
      </button>
    </form>
  );
}
