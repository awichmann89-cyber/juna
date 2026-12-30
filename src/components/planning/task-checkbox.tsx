"use client";

import { useOptimistic } from "react";
import { toggleTask } from "@/app/(app)/aktionen/planning-actions";
import type { TaskItem } from "@/lib/planning-data";
import { cn } from "@/lib/utils";

/**
 * Häkchen einer Aufgabe – springt sofort um, der Server zieht nach.
 * Umgebende Elemente reagieren per `group/task` + `group-has-data-[done=true]/task:…` auf den neuen Stand.
 */
export function TaskCheckbox({ task, size = "md" }: { task: Pick<TaskItem, "id" | "status" | "title">; size?: "sm" | "md" }) {
  const [done, setDone] = useOptimistic(task.status === "erledigt");
  return (
    <form
      className="flex shrink-0"
      action={async (fd) => {
        setDone(fd.get("done") === "true");
        await toggleTask(fd);
      }}
    >
      <input type="hidden" name="taskId" value={task.id} />
      <input type="hidden" name="done" value={done ? "false" : "true"} />
      <button
        type="submit"
        data-done={done}
        aria-label={done ? `„${task.title}“ wieder öffnen` : `„${task.title}“ erledigt`}
        className={cn(
          "tap-area grid place-items-center border-2 transition-colors",
          size === "sm" ? "size-5 rounded-md" : "size-6 rounded-lg",
          done ? "border-success bg-success text-white" : "border-border hover:border-primary",
        )}
      >
        {done && (
          <svg viewBox="0 0 16 16" className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden>
            <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </form>
  );
}
