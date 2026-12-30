import { describe, expect, it } from "vitest";
import { statusDisplay } from "@/lib/topics";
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

describe("Themen", () => {
  it("eigene Statusnamen, Aktionen bleiben unverändert", () => {
    expect(statusDisplay("geplant", "thema").label).toBe("Offen");
    expect(statusDisplay("geplant").label).toBe("Geplant");
  });
});
