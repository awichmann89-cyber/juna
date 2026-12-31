export type NavKey = "uebersicht" | "aktionen" | "sonstiges" | "aufgaben" | "leiterrunde" | "wiki" | "inventar" | "finanzen" | "einstellungen" | "admin";

export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  /** Mobil im „Mehr“-Menü statt in der unteren Leiste (dort passen höchstens 5 Einträge inkl. „Mehr“) */
  more?: boolean;
};

export const orgNav: NavItem[] = [
  { key: "uebersicht", href: "/uebersicht", label: "Übersicht" },
  { key: "aktionen", href: "/aktionen", label: "Aktionen" },
  { key: "sonstiges", href: "/sonstiges", label: "Sonstiges" },
  { key: "aufgaben", href: "/aufgaben", label: "Meine Aufgaben", more: true },
  { key: "leiterrunde", href: "/leiterrunde", label: "Leiterrunde" },
  { key: "finanzen", href: "/finanzen", label: "Finanzen", more: true },
  { key: "wiki", href: "/wiki", label: "Wiki", more: true },
  { key: "inventar", href: "/inventar", label: "Inventar", more: true },
  { key: "einstellungen", href: "/einstellungen", label: "Einstellungen", more: true },
];

export const platformNav: NavItem = { key: "admin", href: "/admin", label: "Plattform", more: true };
