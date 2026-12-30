"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useTransition, type ReactNode } from "react";

export type InstantNavItem = {
  key: string;
  href: string;
  content: ReactNode;
  className?: string;
  /** Eintrag, der nach dem Klick aktiv ist (Standard: dieser). Für Filter, die sich per Klick abwählen lassen. */
  selects?: string;
};

/**
 * Tabs, Ansichten und Filter, die sofort auf den Klick reagieren: Die Markierung springt direkt um,
 * während der Server die Daten lädt. Solange trägt das <nav> `data-pending` – der Inhalt daneben kann
 * sich darüber abblenden (`peer` / `peer-data-pending:opacity-60`).
 * Der aktive Eintrag wird über `aria-current` gestaltet und in schmalen Leisten in den sichtbaren Bereich gerückt.
 */
export function InstantNav({
  items,
  active,
  label,
  current = "page",
  scroll = false,
  className,
  itemClassName,
}: {
  items: InstantNavItem[];
  active: string;
  label: string;
  current?: "page" | "step" | "true";
  scroll?: boolean;
  className?: string;
  itemClassName?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(active);
  const ref = useRef<HTMLElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    const nav = ref.current;
    const el = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && el && nav.scrollWidth > nav.clientWidth) {
      const offset = el.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollTo({
        left: nav.scrollLeft + offset - (nav.clientWidth - el.offsetWidth) / 2,
        behavior: mounted.current ? "smooth" : "instant",
      });
    }
    mounted.current = true;
  }, [shown]);

  return (
    <nav ref={ref} aria-label={label} data-pending={pending || undefined} className={className}>
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          scroll={scroll}
          aria-current={i.key === shown ? current : undefined}
          onNavigate={(e) => {
            e.preventDefault();
            startTransition(() => {
              setShown(i.selects ?? i.key);
              router.push(i.href, { scroll });
            });
          }}
          className={[itemClassName, i.className].filter(Boolean).join(" ")}
        >
          {i.content}
        </Link>
      ))}
    </nav>
  );
}
