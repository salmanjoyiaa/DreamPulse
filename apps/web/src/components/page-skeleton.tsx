import { Skeleton } from "@dreampulse/ui";

/** Placeholder in the shape of a dashboard page: header, tiles, then panels. Keeps the layout from jumping. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="space-y-2.5">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="hidden h-9 w-32 rounded-[10px] sm:block" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card min-h-[128px] p-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-4 h-7 w-20" />
            <Skeleton className="mt-5 h-3.5 w-28" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.75fr_1fr]">
        <div className="card p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-5 h-64 w-full rounded-xl" />
        </div>
        <div className="card space-y-4 p-5">
          <Skeleton className="h-4 w-28" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
