import { Check, RotateCcw } from "lucide-react";
import { setTopicStatus } from "@/app/(app)/aktionen/topic-actions";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionStatus } from "@/db/schema";

export function TopicStatusButton({ id, status }: { id: string; status: ActionStatus }) {
  const done = status === "abgeschlossen";
  return (
    <form action={setTopicStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={done ? "geplant" : "abgeschlossen"} />
      <SubmitButton variant="secondary" size="sm">
        {done ? <RotateCcw className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
        {done ? "Wieder öffnen" : "Thema abschließen"}
      </SubmitButton>
    </form>
  );
}
