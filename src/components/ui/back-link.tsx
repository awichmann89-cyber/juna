import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

/** Zurück-Link über dem Seitentitel – mit ausreichend großer Tippfläche */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-1 -mt-2 mb-1 flex w-fit max-w-full items-center gap-1 py-2 pr-2 text-sm font-semibold text-muted hover:text-fg"
    >
      <ChevronLeft className="size-4 shrink-0" aria-hidden /> <span className="truncate">{children}</span>
    </Link>
  );
}
