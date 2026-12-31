"use client";

import { useActionState, useState } from "react";
import { saveFinanceEntry, type FinanceFormState } from "@/app/(app)/finanzen/actions";
import { LinkButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { centsToInput, financeKindLabels, type FinanceKind } from "@/lib/finance";

type Option = { id: string; label: string };
type Entry = {
  id: string;
  kind: FinanceKind;
  title: string;
  amountCents: number;
  date: string;
  actionId: string | null;
  paidBy: string | null;
  reimbursed: boolean;
  note: string | null;
};

export function FinanceForm({
  entry,
  actionId,
  from,
  today,
  actions,
  topics,
  members,
}: {
  entry?: Entry;
  /** Vorauswahl beim Anlegen */
  actionId?: string;
  /** Aktion, von der aus gebucht wird: dorthin geht es nach dem Speichern zurück */
  from?: string;
  today: string;
  actions: Option[];
  topics: Option[];
  members: Option[];
}) {
  const [state, action] = useActionState<FinanceFormState, FormData>(saveFinanceEntry, {});
  const [kind, setKind] = useState<FinanceKind>(entry?.kind ?? "ausgabe");
  const [paidBy, setPaidBy] = useState(entry?.paidBy ?? "");
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" key={JSON.stringify(v ?? {})}>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {entry && <input type="hidden" name="id" value={entry.id} />}
      {from && <input type="hidden" name="from" value={from} />}
      <fieldset>
        <legend className="sr-only">Art der Buchung</legend>
        <div className="grid grid-cols-2 rounded-xl bg-surface-2 p-1">
          {(["ausgabe", "einnahme"] as const).map((k) => (
            <label
              key={k}
              className="cursor-pointer rounded-lg py-2 text-center text-sm font-semibold text-muted transition-colors has-checked:bg-surface has-checked:text-fg has-checked:shadow-xs has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input type="radio" name="kind" value={k} defaultChecked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {financeKindLabels[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Betrag in Euro" htmlFor="amount" error={fe.amount}>
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={v?.amount ?? (entry ? centsToInput(entry.amountCents) : "")} required maxLength={20} placeholder="0,00" autoComplete="off" autoFocus={!entry} />
        </Field>
        <Field label="Datum" htmlFor="date" error={fe.date}>
          <Input id="date" name="date" type="date" defaultValue={v?.date ?? entry?.date ?? today} required />
        </Field>
      </div>
      <Field label="Wofür?" htmlFor="title" error={fe.title}>
        <Input id="title" name="title" defaultValue={v?.title ?? entry?.title} required maxLength={160} placeholder={kind === "ausgabe" ? "z. B. Getränke" : "z. B. Eintritt, Zuschuss"} />
      </Field>
      <Field label="Gehört zu" htmlFor="actionId" error={fe.actionId}>
        <Select id="actionId" name="actionId" defaultValue={v?.actionId ?? entry?.actionId ?? actionId ?? ""}>
          <option value="">Allgemein (keine Aktion)</option>
          {[
            { label: "Aktionen", options: actions },
            { label: "Sonstiges", options: topics },
          ].map(
            (g) =>
              g.options.length > 0 && (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              ),
          )}
        </Select>
      </Field>
      {kind === "ausgabe" && (
        <>
          <Field label="Bezahlt von" htmlFor="paidBy">
            <Select id="paidBy" name="paidBy" defaultValue={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              <option value="">Kasse der Leiterrunde</option>
              <optgroup label="Privat ausgelegt von">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            </Select>
          </Field>
          {paidBy && (
            <label className="-mt-2 flex min-h-11 items-center gap-3 font-semibold">
              <input type="checkbox" name="reimbursed" defaultChecked={v ? v.reimbursed === "on" : entry?.reimbursed} className="size-5 accent-primary" />
              Auslage ist schon erstattet
            </label>
          )}
        </>
      )}
      <Field label="Notiz" htmlFor="note" error={fe.note}>
        <Textarea id="note" name="note" defaultValue={v?.note ?? entry?.note ?? ""} maxLength={2000} placeholder="z. B. Beleg liegt im Ordner" />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <LinkButton href={from ? `/aktionen/${from}?tab=finanzen` : "/finanzen"} variant="secondary">
          Abbrechen
        </LinkButton>
        <SubmitButton pendingText="Speichern …">{entry ? "Speichern" : "Buchung anlegen"}</SubmitButton>
      </div>
    </form>
  );
}
