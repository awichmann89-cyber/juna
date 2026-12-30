export type NavKey = "uebersicht" | "aktionen" | "sonstiges" | "aufgaben" | "leiterrunde" | "wiki" | "inventar" | "einstellungen" | "admin";

export type NavItem = { key: NavKey; href: string; label: string; mobileLabel?: string; /** mobil unter „Mehr“ statt in der unteren Leiste */ more?: boolean };

export const orgNav: NavItem[] = [
  { key: "uebersicht", href: "/uebersicht", label: "Übersicht" },
  { key: "aktionen", href: "/aktionen", label: "Aktionen" },
  { key: "sonstiges", href: "/sonstiges", label: "Sonstiges", more: true },
  { key: "aufgaben", href: "/aufgaben", label: "Meine Aufgaben", mobileLabel: "Aufgaben" },
  { key: "leiterrunde", href: "/leiterrunde", label: "Leiterrunde" },
  { key: "wiki", href: "/wiki", label: "Wiki", more: true },
  { key: "inventar", href: "/inventar", label: "Inventar", more: true },
  { key: "einstellungen", href: "/einstellungen", label: "Einstellungen", mobileLabel: "Mehr" },
];

export const platformNav: NavItem = { key: "admin", href: "/admin", label: "Plattform" };
