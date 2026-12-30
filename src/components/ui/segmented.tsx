import { InstantNav } from "./instant-nav";

export function Segmented({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <InstantNav
      label="Ansicht"
      active={active}
      className="flex w-full max-w-full overflow-x-auto scrollbar-none rounded-xl bg-surface-2 p-1 sm:w-fit"
      itemClassName="flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-center text-sm font-semibold text-muted transition-colors hover:text-fg aria-[current]:bg-surface aria-[current]:text-fg aria-[current]:shadow-xs"
      items={items.map((i) => ({ key: i.key, href: i.href, content: i.label }))}
    />
  );
}
