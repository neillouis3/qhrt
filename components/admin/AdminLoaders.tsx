import { Skeleton } from '@heroui/react';

export function AdminTableSkeleton({
  rows = 8,
  toolbar = true,
}: {
  rows?: number;
  toolbar?: boolean;
}) {
  return (
    <div role="status" aria-label="Loading" className="flex w-full min-w-0 flex-col gap-3">
      {toolbar ? (
        <div className="flex w-full min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
          <Skeleton className="h-10 min-w-0 flex-1 rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl lg:w-40" />
          <Skeleton className="h-10 w-full rounded-xl lg:w-40" />
        </div>
      ) : null}
      <div className="w-full min-w-0 overflow-hidden rounded-xl bg-default/20">
        <div className="grid grid-cols-4 gap-4 px-4 py-3">
          <Skeleton className="h-3 w-24 max-w-full rounded-lg" />
          <Skeleton className="h-3 w-16 max-w-full rounded-lg" />
          <Skeleton className="h-3 w-16 max-w-full rounded-lg" />
          <Skeleton className="h-3 w-16 max-w-full rounded-lg" />
        </div>
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="grid grid-cols-4 items-center gap-4 border-t border-foreground/5 px-4 py-3.5"
          >
            <Skeleton className="h-4 w-full max-w-56 rounded-lg" />
            <Skeleton className="h-4 w-full max-w-24 rounded-lg" />
            <Skeleton className="h-4 w-full max-w-16 rounded-lg" />
            <Skeleton className="h-4 w-full max-w-20 rounded-lg" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function AdminAccountSkeleton() {
  return (
    <div role="status" aria-label="Loading account" className="flex w-full min-w-0 flex-col gap-10">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <Skeleton className="h-8 w-40 max-w-full rounded-lg" />
        </div>
        <Skeleton className="h-9 w-24 shrink-0 rounded-xl" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-36 rounded-lg" />
        <div className="grid grid-cols-2 gap-5 rounded-xl bg-default/30 p-5 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex min-w-0 flex-col gap-2">
              <Skeleton className="h-3 w-16 rounded-lg" />
              <Skeleton className="h-4 w-full max-w-32 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-20 rounded-lg" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-xl" />
        ))}
      </div>
      <span className="sr-only">Loading account</span>
    </div>
  );
}

export function AdminFactsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className="flex w-full min-w-0 flex-col gap-4">
      <Skeleton className="h-4 w-28 rounded-lg" />
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-3 w-16 rounded-lg" />
            <Skeleton className="h-4 w-full max-w-36 rounded-lg" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function AdminEditorSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex w-full min-w-0 flex-col gap-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-3 w-24 rounded-lg" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-28 w-full rounded-xl" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function AdminSettingsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading account"
      className="grid w-full min-w-0 grid-cols-1 gap-10 lg:grid-cols-[11rem_minmax(0,1fr)]"
    >
      <div className="flex gap-2 overflow-hidden lg:flex-col">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-28 shrink-0 rounded-lg lg:w-full" />
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-8">
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-6 w-40 max-w-full rounded-lg" />
            <Skeleton className="h-4 w-56 max-w-full rounded-lg" />
          </div>
        </div>
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
      <span className="sr-only">Loading account</span>
    </div>
  );
}
