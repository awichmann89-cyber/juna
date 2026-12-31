/** Finanzen – reine Funktionen, nutzbar auf Server und Client. Beträge immer in Cent. */
export type FinanceKind = "einnahme" | "ausgabe";

export const financeKindLabels: Record<FinanceKind, string> = { einnahme: "Einnahme", ausgabe: "Ausgabe" };

export const MAX_CENTS = 99_999_999;

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

export function formatCents(cents: number) {
  return euro.format(cents / 100);
}

/** Wert für das Eingabefeld, z. B. 123456 → "1234,56" */
export function centsToInput(cents: number) {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}

/** Deutsche und einfache Schreibweisen: "12", "12,5", "12.50", "1.234,56 €". Ungültiges → null */
export function parseAmount(input: string): number | null {
  const v = input.replace(/[\s€]/g, "");
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(v) ?? /^(\d+)\.(\d{1,2})$/.exec(v);
  if (!m) return null;
  const cents = Number(m[1]!.replaceAll(".", "")) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return cents >= 1 && cents <= MAX_CENTS ? cents : null;
}

type Amount = { kind: FinanceKind; amountCents: number };

export function totals(entries: Amount[]) {
  let income = 0;
  let expenses = 0;
  for (const e of entries) {
    if (e.kind === "einnahme") income += e.amountCents;
    else expenses += e.amountCents;
  }
  return { income, expenses, balance: income - expenses };
}

/** Buchungen je Aktion zusammenfassen; Reihenfolge wie das erste Vorkommen, ohne Aktion zuletzt */
export function groupByAction<T extends Amount & { actionId: string | null }>(entries: T[]) {
  const groups = new Map<string | null, T[]>();
  for (const e of entries) {
    const list = groups.get(e.actionId);
    if (list) list.push(e);
    else groups.set(e.actionId, [e]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => Number(a === null) - Number(b === null))
    .map(([actionId, list]) => ({ actionId, entries: list, ...totals(list) }));
}
