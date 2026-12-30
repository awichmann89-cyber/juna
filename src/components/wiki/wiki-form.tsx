"use client";

import { useActionState } from "react";
import { saveWikiPage, type WikiFormState } from "@/app/(app)/wiki/actions";
import { LinkButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

export function WikiForm({
  id,
  title,
  category,
  categories,
  cancelHref,
}: {
  id?: string;
  title?: string;
  category?: string | null;
  categories: string[];
  cancelHref: string;
}) {
  const [state, action] = useActionState<WikiFormState, FormData>(saveWikiPage, {});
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
          placeholder="z. B. Schlüssel und Räume im Pfarrheim"
          autoFocus={!id}
        />
      </Field>
      <Field
        label="Kategorie"
        htmlFor="category"
        error={state.fieldErrors?.category}
        hint="Optional. Seiten mit derselben Kategorie stehen in der Übersicht zusammen."
      >
        <Input
          id="category"
          name="category"
          list="wiki-kategorien"
          defaultValue={state.values?.category ?? category ?? ""}
          maxLength={60}
          placeholder="z. B. Räume, Finanzen, Ansprechpersonen"
          autoComplete="off"
        />
      </Field>
      <datalist id="wiki-kategorien">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <LinkButton href={cancelHref} variant="secondary">
          Abbrechen
        </LinkButton>
        <SubmitButton pendingText="Speichern …">{id ? "Speichern" : "Seite anlegen"}</SubmitButton>
      </div>
    </form>
  );
}
