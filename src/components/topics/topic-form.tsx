"use client";

import { useActionState } from "react";
import { saveTopic, type TopicFormState } from "@/app/(app)/aktionen/topic-actions";
import { LinkButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { topicStatusLabels, topicStatusOrder } from "@/lib/topics";

export function TopicForm({ id, title, status, cancelHref }: { id?: string; title?: string; status?: string; cancelHref: string }) {
  const [state, action] = useActionState<TopicFormState, FormData>(saveTopic, {});
  return (
    <form action={action} className="flex flex-col gap-5" key={JSON.stringify(state.values ?? {})}>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {id && <input type="hidden" name="id" value={id} />}
      <Field label="Titel" htmlFor="title" error={state.fieldErrors?.title}>
        <Input
          id="title"
          name="title"
          defaultValue={state.values?.title ?? title}
          required
          maxLength={160}
          placeholder="z. B. Schlüsselliste aktualisieren"
          autoFocus={!id}
        />
      </Field>
      <Field label="Status" htmlFor="status" hint="Offene Themen schlägt juna bei neuen Leiterrunden für die Agenda vor.">
        <Select id="status" name="status" defaultValue={state.values?.status ?? status ?? "geplant"}>
          {topicStatusOrder.map((s) => (
            <option key={s} value={s}>
              {topicStatusLabels[s]}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <LinkButton href={cancelHref} variant="secondary">
          Abbrechen
        </LinkButton>
        <SubmitButton pendingText="Speichern …">{id ? "Speichern" : "Thema anlegen"}</SubmitButton>
      </div>
    </form>
  );
}
