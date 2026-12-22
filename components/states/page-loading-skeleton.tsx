import { Skeleton } from "@/components/ui/skeleton"

export function PageLoadingSkeleton() {
  return (
    <section
      aria-label="Page loading"
      aria-busy="true"
      className="gb-container flex min-h-[65svh] items-center justify-center py-12"
    >
      <div
        role="status"
        className="w-full max-w-2xl rounded-[var(--radius-xl)] border border-border bg-card p-6 sm:p-10"
      >
        <span className="sr-only">Loading page content</span>
        <Skeleton className="mb-5 h-3 w-28" />
        <Skeleton className="mb-6 h-10 w-3/4 max-w-md" />
        <Skeleton className="mb-3 h-4 w-full max-w-xl" />
        <Skeleton className="mb-3 h-4 w-5/6 max-w-lg" />
        <Skeleton className="mt-8 h-10 w-32" />
      </div>
    </section>
  )
}
