import { describe, expect, it } from "vitest";
import { centsToInput, groupByAction, parseAmount, totals } from "@/lib/finance";

describe("Finanzen", () => {
  it("Beträge in deutscher und einfacher Schreibweise lesen", () => {
    const ok: [string, number][] = [
      ["12", 1200],
      ["12,5", 1250],
      ["12,50 €", 1250],
      ["12.50", 1250],
      ["1.234,56", 123456],
      ["1.234", 123400],
      ["1234,56", 123456],
      ["0,01", 1],
      ["999.999,99", 99_999_999],
    ];
    for (const [input, cents] of ok) expect(parseAmount(input), input).toBe(cents);
    for (const bad of ["", "0", "0,00", "-5", "12,345", "1,234.56", "1.23.4", "abc", "1.000.000", "1e3"]) expect(parseAmount(bad), bad).toBeNull();
  });

  it("Eingabewert lässt sich unverändert wieder einlesen", () => {
    for (const c of [1, 10, 105, 123456, 99_999_999]) expect(parseAmount(centsToInput(c))).toBe(c);
  });

  it("Summen gesamt und je Aktion, ohne Aktion zuletzt", () => {
    const entries = [
      { actionId: null, kind: "ausgabe" as const, amountCents: 10 },
      { actionId: "a", kind: "einnahme" as const, amountCents: 30 },
      { actionId: "b", kind: "ausgabe" as const, amountCents: 5 },
      { actionId: "a", kind: "ausgabe" as const, amountCents: 50 },
    ];
    expect(totals(entries)).toEqual({ income: 30, expenses: 65, balance: -35 });
    expect(groupByAction(entries).map((g) => [g.actionId, g.balance])).toEqual([["a", -20], ["b", -5], [null, -10]]);
  });
});
