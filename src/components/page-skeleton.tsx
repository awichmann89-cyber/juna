import { Skeleton } from "@/components/ui/skeleton";

/**
 * Platzhalter beim Laden, der Form der Seite nachempfunden, damit beim Eintreffen der Daten nichts springt.
 * `header={false}` für Seiten, die ihre Überschrift schon außerhalb des Suspense zeigen.
 */
export function PageSkeleton({ header = true, variant = "cards" }: { header?: boolean; variant?: "cards" | "list" | "detail" }) {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Lädt">
      {header && (
        <div className="mb-2 flex flex-col gap-2">
          {variant === "detail" && <Skeleton className="mb-1 h-5 w-24" />}
          <Skeleton className="h-8 w-64 max-w-full md:h-9" />
          <Skeleton className="h-6 w-80 max-w-full" />
        </div>
      )}
      {variant === "cards" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      )}
      {variant === "list" && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      )}
      {variant === "detail" && (
        <>
          <Skeleton className="h-11" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </>
      )}
    </div>
  );
}
