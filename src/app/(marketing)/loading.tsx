/**
 * Route-level loading UI — shown instantly while a page's content streams in.
 * Applies to every route that doesn't define its own loading.tsx.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center gap-4 py-40"
    >
      <span className="relative flex h-14 w-14">
        <span className="absolute inset-0 rounded-full border-4 border-forest-light" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-forest" />
      </span>
      <span className="text-sm font-medium text-slate-mid">Loading…</span>
    </div>
  );
}
