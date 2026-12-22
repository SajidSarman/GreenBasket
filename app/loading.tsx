import { PageLoadingSkeleton } from "@/components/states/page-loading-skeleton"

export default function Loading() {
  return (
    <main className="flex-1">
      <PageLoadingSkeleton />
    </main>
  )
}
