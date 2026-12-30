import { describe, expect, it } from "vitest";
import { moveCard, statusDisplay } from "@/lib/topics";
import { excerpt, likePattern } from "@/lib/wiki";

describe("Wiki", () => {
  it("Ausschnitt zeigt den Anfang oder die Stelle rund um den Treffer", () => {
    expect(excerpt("Kurz\nund   knapp")).toBe("Kurz und knapp");
    const long = `${"Anfang ".repeat(40)}Schlüsselkasten ${"Ende ".repeat(40)}`;
    expect(excerpt(long)).toMatch(/^Anfang.* …$/);
    const hit = excerpt(long, "schlüsselkasten");
    expect(hit).toContain("Schlüsselkasten");
    expect(hit).toMatch(/^… .* …$/);
  });

  it("Platzhalter in der Suche werden wörtlich genommen", () => {
    expect(likePattern("100%_\\")).toBe("%100\\%\\_\\\\%");
  });
});

describe("Sonstiges", () => {
  it("eigene Statusnamen, Aktionen bleiben unverändert", () => {
    expect(statusDisplay("geplant", "thema").label).toBe("Offen");
    expect(statusDisplay("geplant").label).toBe("Geplant");
  });

  it("Karten verschieben: vor eine andere, ans Ende, auf sich selbst", () => {
    const cards = [
      { id: "a", status: "geplant" as const },
      { id: "b", status: "geplant" as const },
      { id: "c", status: "in_planung" as const },
    ];
    const show = (list: { id: string; status: string }[]) => list.map((c) => `${c.id}:${c.status}`).join(" ");
    expect(show(moveCard(cards, { id: "b", status: "geplant", beforeId: "a" }))).toBe("b:geplant a:geplant c:in_planung");
    expect(show(moveCard(cards, { id: "a", status: "in_planung", beforeId: "c" }))).toBe("b:geplant a:in_planung c:in_planung");
    expect(show(moveCard(cards, { id: "a", status: "in_planung", beforeId: null }))).toBe("b:geplant c:in_planung a:in_planung");
    expect(moveCard(cards, { id: "a", status: "geplant", beforeId: "a" })).toBe(cards);
  });
});
