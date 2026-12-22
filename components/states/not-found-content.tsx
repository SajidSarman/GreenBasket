import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@/components/ui/button"

export function NotFoundContent() {
  return (
    <main className="gb-container flex flex-1 items-center justify-center py-12">
      <section
        aria-labelledby="not-found-title"
        className="w-full max-w-xl text-center"
      >
        <p className="font-heading text-6xl font-bold tracking-tight text-primary sm:text-8xl">
          404
        </p>
        <p className="gb-eyebrow mt-5">Page not found</p>
        <h1
          id="not-found-title"
          className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          We can&apos;t find that page
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          The link may be outdated, or the page may have moved.
        </p>
        <Button
          render={<Link href="/" />}
          nativeButton={false}
          className="mt-7"
        >
          <ArrowLeft aria-hidden="true" />
          Return home
        </Button>
      </section>
    </main>
  )
}
