"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { BookOpen, CalendarDays, LayoutDashboard, ListChecks, Settings, ShieldCheck, Users, Menu, Package, SquareKanban, Wallet, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem, NavKey } from "./nav-items";

const icons: Record<NavKey, typeof CalendarDays> = {
  uebersicht: LayoutDashboard,
  aktionen: CalendarDays,
  aufgaben: ListChecks,
  leiterrunde: Users,
  wiki: BookOpen,
  sonstiges: SquareKanban,
  inventar: Package,
  finanzen: Wallet,
  einstellungen: Settings,
  admin: ShieldCheck,
};

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Hauptnavigation" className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = icons[item.key];
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition-colors",
              active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

const tabClass = "flex w-full flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-bold";

function TabContent({ icon: Icon, label, active }: { icon: typeof CalendarDays; label: string; active: boolean }) {
  return (
    <>
      <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-primary-soft")}>
        <Icon className="size-[22px]" aria-hidden />
      </span>
      {label}
    </>
  );
}

/** Untere Leiste auf dem Handy; Einträge mit `more` öffnen sich über „Mehr“ als Menü von unten */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  // Ein einzelner Eintrag (Plattform-Admin ohne Organisation) braucht kein Menü
  const tabs = items.length > 1 ? items.filter((i) => !i.more) : items;
  const more = items.filter((i) => !tabs.includes(i));
  const moreActive = more.some((i) => isActive(pathname, i.href));
  const close = () => sheet.current?.close();
  return (
    <>
      <nav
        aria-label="Hauptnavigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          {tabs.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.key} className="min-w-0 flex-1">
                <Link href={item.href} aria-current={active ? "page" : undefined} className={cn(tabClass, active ? "text-primary" : "text-muted")}>
                  <TabContent icon={icons[item.key]} label={item.label} active={active} />
                </Link>
              </li>
            );
          })}
          {more.length > 0 && (
            <li className="min-w-0 flex-1">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => sheet.current?.showModal()}
                className={cn(tabClass, moreActive ? "text-primary" : "text-muted")}
              >
                <TabContent icon={Menu} label="Mehr" active={moreActive} />
              </button>
            </li>
          )}
        </ul>
      </nav>
      {more.length > 0 && (
        <dialog
          ref={sheet}
          aria-label="Mehr"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
          className="nav-sheet mx-auto mt-auto mb-0 w-full max-w-lg overscroll-contain rounded-t-3xl border-t border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-black/40"
        >
          <div className="px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <div className="mb-1 flex items-center justify-between pl-3">
              <h2 className="font-bold">Mehr</h2>
              <button type="button" onClick={close} aria-label="Schließen" className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {more.map((item) => {
                const Icon = icons[item.key];
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-4 rounded-2xl px-3 py-2.5 font-bold transition-colors",
                        active ? "bg-primary-soft text-primary" : "hover:bg-surface-2 active:bg-surface-2",
                      )}
                    >
                      <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </dialog>
      )}
    </>
  );
}
