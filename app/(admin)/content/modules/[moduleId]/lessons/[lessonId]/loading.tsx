export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex h-full min-h-0 w-full flex-1 flex-col gap-3 p-3">
      <div className="h-12 w-full max-w-md rounded-2xl bg-default/30" />
      <div className="min-h-0 w-full flex-1 rounded-2xl bg-default/20" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
