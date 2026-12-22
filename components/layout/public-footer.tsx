import Link from "next/link"
import { Sprout } from "lucide-react"

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="gb-container flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/"
          aria-label="GreenBasket home"
          className="inline-flex w-fit items-center gap-2 rounded-lg text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Sprout aria-hidden="true" className="size-5 text-primary" />
          <span className="font-heading font-semibold">GreenBasket</span>
        </Link>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-2">
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Home
          </Link>
          <Link
            href="/shop"
            className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Shop
          </Link>
        </nav>
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} GreenBasket
        </p>
      </div>
    </footer>
  )
}
