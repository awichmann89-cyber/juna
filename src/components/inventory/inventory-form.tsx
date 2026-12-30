"use client";

import { useActionState } from "react";
import { saveInventoryItem, type InventoryFormState } from "@/app/(app)/inventar/actions";
import { LinkButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { conditionLabels, inventoryConditions } from "@/lib/inventory";

type Item = {
  id: string;
  name: string;
  category: string | null;
  quantity: number;
  location: string | null;
  condition: string;
  lentTo: string | null;
  note: string | null;
};

export function InventoryForm({ item, categories, locations }: { item?: Item; categories: string[]; locations: string[] }) {
  const [state, action] = useActionState<InventoryFormState, FormData>(saveInventoryItem, {});
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" key={JSON.stringify(v ?? {})}>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_120px]">
        <Field label="Gegenstand" htmlFor="name" error={fe.name}>
          <Input id="name" name="name" defaultValue={v?.name ?? item?.name} required maxLength={160} placeholder="z. B. Bierzeltgarnitur" autoFocus={!item} />
        </Field>
        <Field label="Anzahl" htmlFor="quantity" error={fe.quantity}>
          <Input id="quantity" name="quantity" type="number" inputMode="numeric" min={0} max={100000} step={1} defaultValue={v?.quantity ?? item?.quantity ?? 1} required />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Kategorie" htmlFor="category" error={fe.category}>
          <Input id="category" name="category" list="inventar-kategorien" defaultValue={v?.category ?? item?.category ?? ""} maxLength={60} placeholder="z. B. Küche, Spiele, Technik" autoComplete="off" />
        </Field>
        <Field label="Lagerort" htmlFor="location" error={fe.location}>
          <Input id="location" name="location" list="inventar-orte" defaultValue={v?.location ?? item?.location ?? ""} maxLength={200} placeholder="z. B. Keller, Regal 2" autoComplete="off" />
        </Field>
        <Field label="Zustand" htmlFor="condition">
          <Select id="condition" name="condition" defaultValue={v?.condition ?? item?.condition ?? "gut"}>
            {inventoryConditions.map((c) => (
              <option key={c} value={c}>
                {conditionLabels[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ausgeliehen an" htmlFor="lentTo" error={fe.lentTo} hint="Leer = im Lager">
          <Input id="lentTo" name="lentTo" defaultValue={v?.lentTo ?? item?.lentTo ?? ""} maxLength={160} placeholder="z. B. KjG, bis Sonntag" autoComplete="off" />
        </Field>
      </div>
      <Field label="Notiz" htmlFor="note" error={fe.note}>
        <Textarea id="note" name="note" defaultValue={v?.note ?? item?.note ?? ""} maxLength={2000} placeholder="z. B. ein Bein wackelt, Schlüssel im Büro" />
      </Field>
      <datalist id="inventar-kategorien">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="inventar-orte">
        {locations.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <LinkButton href="/inventar" variant="secondary">
          Abbrechen
        </LinkButton>
        <SubmitButton pendingText="Speichern …">{item ? "Speichern" : "Hinzufügen"}</SubmitButton>
      </div>
    </form>
  );
}
