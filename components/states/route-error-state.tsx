"use client"

import Link from "next/link"
import { CircleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

type RouteErrorStateProps = {
  retry: () => void
  errorReference?: string
}

export function RouteErrorState({
  retry,
  errorReference,
}: RouteErrorStateProps) {
  return (
    <main className="gb-container flex min-h-[65svh] items-center justify-center py-12">
      <section
        aria-labelledby="route-error-title"
        className="w-full max-w-xl rounded-[var(--radius-xl)] border border-border bg-card p-6 text-center shadow-sm sm:p-10"
      >
        <span className="mx-auto mb-5 inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <CircleAlert aria-hidden="true" className="size-6" />
        </span>
        <p className="gb-eyebrow">Something went wrong</p>
        <h1
          id="route-error-title"
          className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          We couldn&apos;t load this page
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          Please try again. If the problem continues, return home and try again
          later.
        </p>
        {errorReference && (
          <p className="mt-4 text-xs text-muted-foreground">
            Reference: <code>{errorReference}</code>
          </p>
        )}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button onClick={retry}>Try again</Button>
          <Button
            render={<Link href="/" />}
            nativeButton={false}
            variant="outline"
          >
            Return home
          </Button>
        </div>
      </section>
    </main>
  )
}
